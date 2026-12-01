#!/usr/bin/env python3
"""Tests du sélecteur de lieux OSM (exécuté par carto-ci)."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import places  # noqa: E402


def feature(ref, tags, geometry):
    return {"type": "Feature", "id": ref, "properties": tags, "geometry": geometry}


POINT = {"type": "Point", "coordinates": [9.45, 0.40]}


class PlacesTest(unittest.TestCase):
    def test_filtres_couvrent_chaque_regle(self):
        expressions = places.filters()
        self.assertTrue(any(e.startswith("nwr/amenity=") for e in expressions))
        joined = " ".join(expressions)
        for key, value in places.RULES:
            self.assertIn(key, joined)
            self.assertIn(value, joined)

    def test_categorie_et_poids(self):
        rows = places.places([feature("n1", {"amenity": "fuel", "name": "Station Glass"}, POINT)])
        self.assertEqual(rows, [("n1", "Station Glass", "fuel_station", 7, 9.45, 0.4)])

    def test_nom_francais_prioritaire_et_espaces_normalises(self):
        tags = {"amenity": "school", "name": "School", "name:fr": "  École   Akébé "}
        self.assertEqual(places.places([feature("n2", tags, POINT)])[0][1], "École Akébé")

    def test_ignore_sans_nom_ou_hors_regles(self):
        rows = places.places([
            feature("n3", {"amenity": "fuel"}, POINT),
            feature("n4", {"amenity": "bench", "name": "Banc public"}, POINT),
            feature("n5", {"amenity": "bar", "name": "AB"}, POINT),
        ])
        self.assertEqual(rows, [])

    def test_surface_au_centre_des_sommets(self):
        square = {"type": "Polygon", "coordinates": [[[9.0, 0.0], [9.2, 0.0], [9.2, 0.2], [9.0, 0.2], [9.0, 0.0]]]}
        row = places.places([feature("w9", {"amenity": "marketplace", "name": "Marché"}, square)])[0]
        self.assertEqual((row[4], row[5]), (9.1, 0.1))

    def test_doublon_proche_garde_la_reference_stable(self):
        near = {"type": "Point", "coordinates": [9.4501, 0.4001]}
        rows = places.places([
            feature("w20", {"amenity": "pharmacy", "name": "Pharmacie du Port"}, near),
            feature("n30", {"amenity": "pharmacy", "name": "pharmacie du port"}, POINT),
        ])
        self.assertEqual([r[0] for r in rows], ["n30"])

    def test_reference_invalide_ignoree(self):
        self.assertEqual(places.places([feature("x1", {"amenity": "fuel", "name": "Total"}, POINT)]), [])


if __name__ == "__main__":
    unittest.main()
