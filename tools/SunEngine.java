import java.awt.geom.Path2D;
import java.io.*;
import java.time.LocalDate;
import java.util.*;

/** Direct-beam visibility on flat ground, using metre coordinates east, south, up. */
public final class SunEngine {
    static final int START = 480, END = 1020, STEP = 5;
    // Keep tracing after the final selectable departure to cover arrival.
    static final double SAMPLE_METRES = 1.25;
    record Point(double x, double y) {}
    record Vector(double east, double south, double up) {}
    record Link(Point a, Point b, double length, boolean covered) {}
    static int samples(Link link) {
        return (int)Math.ceil(link.length / SAMPLE_METRES);
    }

    static Point midpoint(Link link, int index, int count) {
        double t = (index + .5) / count;
        return new Point(link.a.x + t * (link.b.x - link.a.x),
                         link.a.y + t * (link.b.y - link.a.y));
    }
    record Segment(Point a, Point b) {}
    record Data(double latitude, double longitude, LocalDate date, List<Block> blocks,
                List<Link> links, List<Point> benches) {}

    // NOAA fractional-year approximation. The input clock is fixed to IST (UTC+05:30).
    static Vector sun(double latitude, double longitude, LocalDate date, int minute) {
        double g = 2 * Math.PI / date.lengthOfYear() *
                (date.getDayOfYear() - 1 + (minute - 720) / 1440.0);
        double eot = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g)
                - .014615 * Math.cos(2*g) - .040849 * Math.sin(2*g));
        double decl = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g)
                - .006758 * Math.cos(2*g) + .000907 * Math.sin(2*g)
                - .002697 * Math.cos(3*g) + .00148 * Math.sin(3*g);
        double ha = Math.toRadians((minute + eot + 4*longitude - 330) / 4 - 180);
        double lat = Math.toRadians(latitude);
        double projected = Math.cos(decl) * Math.cos(ha);
        return new Vector(-Math.cos(decl) * Math.sin(ha),
                Math.sin(lat) * projected - Math.cos(lat) * Math.sin(decl),
                Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * projected);
    }

    static final class Block {
        final double height;
        final Path2D.Double footprint = new Path2D.Double(Path2D.WIND_EVEN_ODD);
        final List<Segment> walls = new ArrayList<>();

        Block(double height, List<List<Point>> rings) {
            this.height = height;
            for (var ring : rings) {
                Point prev = ring.getLast();
                footprint.moveTo(prev.x, prev.y);
                for (Point pt : ring) {
                    if (!prev.equals(pt)) {
                        footprint.lineTo(pt.x, pt.y);
                        walls.add(new Segment(prev, pt));
                    }
                    prev = pt;
                }
                footprint.closePath();
            }
            // Finish creating bounds before the geometry is shared between workers.
            footprint.getBounds2D();
        }

        // Trace only as far as this block's roof. Courtyards use even-odd fill.
        boolean occludes(Point p, double dx, double dy) {
            if (footprint.contains(p.x, p.y)) return true;
            for (Segment s : walls) {
                double wx = s.b.x - s.a.x, wy = s.b.y - s.a.y;
                double det = dx * wy - dy * wx;
                if (Math.abs(det) < 1e-10) continue;
                double ax = s.a.x - p.x, ay = s.a.y - p.y;
                double alongRay = (ax * wy - ay * wx) / det;
                if (alongRay < 0 || alongRay > 1) continue;
                double alongWall = (ax * dy - ay * dx) / det;
                if (alongWall >= 0 && alongWall <= 1) return true;
            }
            return false;
        }
    }

    record Shadow(Block block, double dx, double dy, double left, double top,
                  double right, double bottom) {}

    /** Index swept building bounds in a 20 m grid, then intersect candidate walls exactly. */
    static final class Sky {
        static final int CELLS = 50;
        final List<List<Shadow>> grid = new ArrayList<>(Collections.nCopies(CELLS * CELLS, null));
        final boolean night;

        static int cell(double metres) {
            return Math.clamp((int)Math.floor(metres / 20) + CELLS / 2, 0, CELLS - 1);
        }

        Sky(Vector v, List<Block> blocks) {
            night = v.up <= 0;
            if (night) return;
            for (Block block : blocks) {
                double dx = block.height * v.east / v.up, dy = block.height * v.south / v.up;
                var r = block.footprint.getBounds2D();
                Shadow sh = new Shadow(block, dx, dy,
                        r.getMinX() - Math.max(0, dx), r.getMinY() - Math.max(0, dy),
                        r.getMaxX() - Math.min(0, dx), r.getMaxY() - Math.min(0, dy));
                for (int y = cell(sh.top); y <= cell(sh.bottom); y++) {
                    for (int x = cell(sh.left); x <= cell(sh.right); x++) {
                        int i = y * CELLS + x;
                        if (grid.get(i) == null) grid.set(i, new ArrayList<>());
                        grid.get(i).add(sh);
                    }
                }
            }
        }

        boolean shaded(Point p) {
            if (night) return true;
            var candidates = grid.get(cell(p.y) * CELLS + cell(p.x));
            if (candidates == null) return false;
            for (Shadow sh : candidates) {
                if (p.x < sh.left || p.x > sh.right || p.y < sh.top || p.y > sh.bottom) continue;
                if (sh.block.occludes(p, sh.dx, sh.dy)) return true;
            }
            return false;
        }

        double shade(Link link) {
            if (night || link.covered) return link.length;
            int n = samples(link);
            int hits = 0;
            for (int i = 0; i < n; i++) {
                if (shaded(midpoint(link, i, n))) hits++;
            }
            return link.length * hits / n;
        }
    }

    static double round(double d, double precision) {
        return Math.round(d * precision) / precision;
    }

    static String simulate(Data data, int minute) {
        Vector v = sun(data.latitude, data.longitude, data.date, minute);
        Sky sky = new Sky(v, data.blocks);
        StringJoiner shade = new StringJoiner(","), lit = new StringJoiner(",");
        for (Link link : data.links) {
            double length = round(sky.shade(link), 1000);
            shade.add(length == 0 ? "0" : Double.toString(length));
        }
        for (Point bench : data.benches) lit.add(sky.shaded(bench) ? "0" : "1");
        return "{\"minute\":" + minute + ",\"sun\":[" + round(v.east, 1e8) + ","
                + round(v.south, 1e8) + "," + round(v.up, 1e8) + "],\"shade\":["
                + shade + "],\"lit\":[" + lit + "]}";
    }

    /** Store only state transitions. Each edge has its own ordered row of
     * sample points. A change at offset zero means the point starts in sun. */
    static String replay(Data data, int tail) {
        if (tail < 1 || tail > 120) throw new IllegalArgumentException("Bad trace horizon");
        int count = END + tail - START + 1;
        int sampleCount = data.links.stream().mapToInt(SunEngine::samples).sum();
        var directions = new String[count];
        var daylight = new BitSet[count];
        Arrays.parallelSetAll(daylight, minute -> {
            Vector v = sun(data.latitude, data.longitude, data.date, START + minute);
            directions[minute] = "[" + round(v.east, 1e8) + "," + round(v.south, 1e8)
                    + "," + round(v.up, 1e8) + "]";
            var sky = new Sky(v, data.blocks);
            var light = new BitSet(sampleCount);
            int offset = 0;
            for (Link link : data.links) {
                int n = samples(link);
                if (!link.covered) {
                    for (int i = 0; i < n; i++)
                        if (!sky.shaded(midpoint(link, i, n))) light.set(offset+i);
                }
                offset += n;
            }
            return light;
        });
        int sample = 0, events = 0;
        var rows = new StringJoiner(",", "[", "]");
        for (Link link : data.links) {
            var row = new StringJoiner(",", "[", "]");
            for (int i=0; i<samples(link); i++, sample++) {
                boolean wasLit = false;
                var changes = new StringJoiner(",", "[", "]");
                for (int t=0; t<count; t++) {
                    boolean lit = daylight[t].get(sample);
                    if (lit != wasLit) {
                        changes.add(Integer.toString(t));
                        wasLit = lit;
                        events++;
                    }
                }
                row.add(changes.toString());
            }
            rows.add(row.toString());
        }
        System.err.printf(Locale.ROOT,
                "%,d walking samples | %d minutes | %,d visibility states | %,d changes%n",
                sampleCount, count, sampleCount * count, events);
        return "{\"start\":" + START + ",\"sun\":[" + String.join(",", directions)
                + "],\"changes\":" + rows + "}";
    }

    /** Compact whitespace stream from prepare.py avoids a third-party JSON dependency. */
    static final class Input {
        final BufferedReader reader = new BufferedReader(new InputStreamReader(System.in));
        StringTokenizer tokens = new StringTokenizer("");
        String next() throws IOException {
            while (!tokens.hasMoreTokens()) tokens = new StringTokenizer(reader.readLine());
            return tokens.nextToken();
        }
        int count() throws IOException { return Integer.parseInt(next()); }
        double number() throws IOException { return Double.parseDouble(next()); }
        Point point() throws IOException { return new Point(number(), number()); }
        Data read() throws IOException {
            double lat = number(), lon = number();
            LocalDate date = LocalDate.parse(next());
            List<Block> blocks = new ArrayList<>();
            for (int n = count(); n > 0; n--) {
                double height = number();
                List<List<Point>> rings = new ArrayList<>();
                for (int r = count(); r > 0; r--) {
                    List<Point> ring = new ArrayList<>();
                    for (int j = count(); j > 0; j--) ring.add(point());
                    rings.add(ring);
                }
                blocks.add(new Block(height, rings));
            }
            List<Link> links = new ArrayList<>();
            for (int n = count(); n > 0; n--)
                links.add(new Link(point(), point(), number(), count() != 0));
            List<Point> benches = new ArrayList<>();
            for (int n = count(); n > 0; n--) benches.add(point());
            return new Data(lat, lon, date, blocks, links, benches);
        }
    }

    public static void main(String[] args) throws IOException {
        var data = new Input().read();
        System.err.println("Runtime: " + System.getProperty("java.vendor.version", "JDK")
                + " / " + Runtime.version());
        System.err.printf("%d buildings | %d walk links | %d benches%n",
                data.blocks.size(), data.links.size(), data.benches.size());
        if (args.length >= 1 && args[0].equals("--replay")) {
            System.out.println(replay(data, args.length > 1 ? Integer.parseInt(args[1]) : 20));
            return;
        }
        String[] times = new String[1 + (END - START) / STEP];
        Arrays.parallelSetAll(times, i -> simulate(data, START + STEP * i));
        System.out.println("[" + String.join(",", times) + "]");
        System.err.printf("%d snapshots | %,d link measurements | %,d bench checks%n",
                times.length, times.length * data.links.size(), times.length * data.benches.size());
    }
}
