#!/usr/bin/env python3
"""Tests de detect.py (bibliothèque standard) : python3 test_detect.py"""

import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(__file__))
import detect  # noqa: E402

# Une piste nord-sud à Libreville : un point tous les ~22 m.
TRACK = [[9.45, 0.4 + i * 0.0002] for i in range(8)]


def trace(tid, driver, coords, at="2026-12-01T08:00:00Z"):
    return {"id": tid, "driver_id": driver, "at": at, "coords": coords}


def all_off(coords):
    return [True] * len(coords)


class DetectTest(unittest.TestCase):
    def test_offnet_runs_garde_les_suites_assez_longues(self):
        coords = TRACK
        flags = [False, True, True, False, True, True, True, True]
        runs = detect.offnet_runs(coords, flags)
        self.assertEqual(runs, [coords[4:8]])

    def test_offnet_flags_lit_type_et_distance(self):
        matched = [{"type": "matched", "distance_from_trace_point": 3},
                   {"type": "matched", "distance_from_trace_point": 40},
                   {"type": "unmatched"}]
        self.assertEqual(detect.offnet_flags(matched, 4), [False, True, True, True])

    def test_deux_chauffeurs_sur_la_meme_piste_font_un_couloir(self):
        shifted = [[c[0] + 0.00005, c[1]] for c in TRACK]  # ~5,5 m à côté
        rows = detect.detect(
            [trace("t1", "d1", TRACK), trace("t2", "d1", TRACK, "2026-12-02T08:00:00Z"),
             trace("t3", "d2", shifted, "2026-12-03T08:00:00Z")],
            all_off,
        )
        self.assertEqual(len(rows), 1)
        wkt, support, drivers, start, end, ids = rows[0]
        self.assertTrue(wkt.startswith("SRID=4326;LINESTRING(9.450000 0.400000,"))
        self.assertEqual((support, drivers), (3, 2))
        self.assertEqual((start, end), ("2026-12-01T08:00:00Z", "2026-12-03T08:00:00Z"))
        self.assertEqual(ids, '["t1", "t2", "t3"]')

    def test_une_piste_eloignee_fait_un_autre_couloir(self):
        far = [[c[0] + 0.002, c[1]] for c in TRACK]  # ~220 m
        rows = detect.detect([trace("t1", "d1", TRACK), trace("t2", "d2", far)], all_off)
        self.assertEqual(len(rows), 2)

    def test_une_trace_sur_le_reseau_ne_propose_rien(self):
        rows = detect.detect([trace("t1", "d1", TRACK)], lambda c: [False] * len(c))
        self.assertEqual(rows, [])

    def test_trop_court_ou_trop_peu_de_points(self):
        self.assertEqual(detect.detect([trace("t1", "d1", TRACK[:2])], all_off), [])
        self.assertEqual(detect.offnet_runs(TRACK[:3], [True] * 3), [])  # 44 m < 60 m


if __name__ == "__main__":
    unittest.main()
