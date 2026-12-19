import java.time.LocalDate;
import java.util.List;
import java.util.Random;

public class SunEngineTest {
    static SunEngine.Point p(double x, double y) { return new SunEngine.Point(x, y); }
    static void check(boolean condition, String description) {
        if (!condition) throw new AssertionError(description);
    }
    static void near(double expected, double actual, double tolerance) {
        check(Math.abs(expected - actual) < tolerance, expected + " versus " + actual);
    }

    static void solar() {
        var winter = LocalDate.of(2026, 12, 21);
        var morning = SunEngine.sun(28.63281, 77.219708, winter, 480);
        var noon = SunEngine.sun(28.63281, 77.219708, winter, 739);
        var evening = SunEngine.sun(28.63281, 77.219708, winter, 1020);
        check(morning.east() > 0 && evening.east() < 0, "Sun moves from east to west");
        check(noon.south() > 0 && Math.abs(noon.east()) < .01, "Local solar noon");
        near(90 - 28.63281 - 23.44, Math.toDegrees(Math.asin(noon.up())), .1);
        for (int i=480; i<=1020; i+=5) {
            var v = SunEngine.sun(28.63281, 77.219708, winter, i);
            near(1, Math.hypot(Math.hypot(v.east(), v.south()), v.up()), 1e-12);
            check(v.up() > 0 && v.south() > 0, "Winter daytime in Delhi");
        }
        System.out.println("PASS | solar noon, direction and 109 daylight vectors");
    }

    static void geometry() {
        var outer = List.of(p(0,0), p(10,0), p(10,10), p(0,10), p(0,0));
        var hole = List.of(p(2,2), p(2,8), p(8,8), p(8,2), p(2,2));
        var block = new SunEngine.Block(10, List.of(outer, hole));
        var blocks = List.of(block);
        var beam = new SunEngine.Vector(0, .70710678, .70710678);
        var sky = new SunEngine.Sky(beam, blocks);
        check(sky.shaded(p(5,-9.99)) && !sky.shaded(p(5,-10.01)), "10 m wall at 45 degrees");
        check(!sky.shaded(p(5,11)) && !sky.shaded(p(11,-5)), "Outside the shadow");
        check(sky.shaded(p(5,5)), "Courtyard shaded at low sun");
        var overhead = new SunEngine.Sky(new SunEngine.Vector(0,0,1), blocks);
        check(!overhead.shaded(p(5,5)) && overhead.shaded(p(1,1)), "Open courtyard at zenith");
        near(10, sky.shade(new SunEngine.Link(p(-5,-5),p(15,-5),20,false)), 1e-8);
        near(20, sky.shade(new SunEngine.Link(p(-5,15),p(15,15),20,true)), 1e-8);
        check(new SunEngine.Sky(new SunEngine.Vector(0,0,-1), List.of()).shaded(p(0,0)), "Night");
        var swapped = new SunEngine.Sky(beam, List.of(
                new SunEngine.Block(10, List.of(outer.reversed(), hole.reversed()))));
        check(swapped.shaded(p(5,-9)), "Winding invariance");
        System.out.println("PASS | wall, courtyard, covered arcade, link sampling and night");
    }

    static void rectangleOracle() {
        var polygon = List.of(p(-8,-4), p(8,-4), p(8,4), p(-8,4));
        var block = new SunEngine.Block(14, List.of(polygon));
        // Independent slab intersection. For how much of the ray are x and
        // y simultaneously between the opposing walls and below the roof?
        var rnd = new Random(77);
        for (int dir = 0; dir < 40; dir++) {
            double dx = rnd.nextDouble(-4,4), dy = rnd.nextDouble(-4,4);
            var sky = new SunEngine.Sky(new SunEngine.Vector(dx,dy,1), List.of(block));
            for (int i=0; i<1000; i++) {
                double x = rnd.nextDouble(-60,60), y = rnd.nextDouble(-60,60);
                double a = (-8-x)/dx, b = (8-x)/dx, c = (-4-y)/dy, d = (4-y)/dy;
                double start = Math.max(0, Math.max(Math.min(a,b),Math.min(c,d)));
                double end = Math.min(14, Math.min(Math.max(a,b),Math.max(c,d)));
                check((start <= end) == sky.shaded(p(x,y)), "Rectangle intersection");
            }
        }
        System.out.println("PASS | 40,000 rays compared with independent rectangle intersections");
    }

    public static void main(String[] args) {
        solar();
        geometry();
        rectangleOracle();
    }
}
