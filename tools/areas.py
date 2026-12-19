"""Public landmarks on the connected pedestrian networks. x east, y south in metres."""
AREAS = {
    "delhi": dict(center=(28.63281, 77.219708), east=97800,
                  source="map", asset="city", pair=(9, 8)),
    "church": dict(
        center=(12.9748, 77.6043), east=108478, source="church", asset="church",
        pair=(1, 16), tail=25,
        anchors=[
            ("The Book Room", -336, -179), ("MG Road Boulevard", -217, -205),
            ("Rangoli Metro Art Center", -98, -177), ("Koshy’s", -306, -92),
            ("Goobe’s Book Republic", -224, -112), ("Church Street Social", -184, -107),
            ("MG Road Metro A", 235, -95), ("MG Road Metro D", 250, -2),
            ("Blossom Book House", 100, -2), ("The Bookworm", 141, 65),
            ("The Bookhive", 271, 14), ("Matteo’s Coffee", 301, 50),
            ("St. Mark’s Circle", -326, 196), ("Museum Road Post Office", -91, 195),
            ("Rest House Park", 113, 231), ("Forum Rex Walk", 250, 230),
            ("Opera Circle", 303, 310), ("Dhanalakshmi Tiffin Room", -218, -133),
            ("MG Road Metro B", 313, -77), ("K.C. Das", -273, -118),
        ],
        labels=[("Church Street", -180, -91), ("MG Road", 217, -92),
                ("Rest House Park", 113, 231), ("St. Mark’s Circle", -326, 196),
                ("Sandesha Museum", -64, 218), ("National Flag Square", 312, 298)],
    ),
    "fort": dict(
        center=(18.93195, 72.8318), east=105298, source="fort", asset="fort",
        pair=(12, 2), step=0,
        anchors=[
            ("Churchgate bus stop", -335, -115), ("Cross Maidan Garden", -251, -176),
            ("Bhikha Behram Well", -204, -111), ("Gokhale statue", -262, -109),
            ("Mumbai Gymkhana stop", -81, -327), ("Ramdeo Podar Chowk", -186, -81),
            ("Flora Fountain", -31, -60), ("Hutatma Chowk stop", -66, -280),
            ("Sir JJ College", 44, -99), ("Colaba Traffic Police", -153, -347),
            ("Tata Communications", -119, -286), ("Kitab Khana", 4, -12),
            # Descriptive waypoints at mapped footway bends, not POI names.
            ("Cross Maidan NW bend", -300, -238), ("Cross Maidan NE bend", -182, -218),
        ],
        labels=[("Cross Maidan Garden", -251, -176), ("Flora Fountain", -31, -60),
                ("Kitab Khana", 4, -12), ("Ahilyabai Holkar Chowk", -186, -131)],
    ),
}
