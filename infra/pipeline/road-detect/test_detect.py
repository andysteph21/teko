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

    def test_une_trace_qui_sort_deux_fois_compte_un_seul_passage(self):
        coords = TRACK + [[9.4501, 0.4016]] + TRACK
        flags = [True] * 8 + [False] + [True] * 8
        rows = detect.detect([trace("t1", "d1", coords)], lambda c: flags)
        self.assertEqual(rows[0][1:3], [1, 1])

    def test_trace_refusee_par_valhalla_ignoree(self):
        self.assertEqual(detect.detect([trace("t1", "d1", TRACK)], lambda c: None), [])

    def test_decoupage_par_morceaux(self):
        calls = []

        def match(chunk):
            calls.append(len(chunk))
            return [True] * len(chunk)

        coords = [[9.45, 0.4 + i * 0.0001] for i in range(detect.CHUNK_POINTS * 2 + 1)]
        flags = detect.match_in_chunks(coords, match)
        self.assertEqual(calls, [detect.CHUNK_POINTS, detect.CHUNK_POINTS])
        self.assertEqual(len(flags), len(coords))
        self.assertIsNone(detect.match_in_chunks(TRACK, lambda c: None))

    def test_trop_court_ou_trop_peu_de_points(self):
        self.assertEqual(detect.detect([trace("t1", "d1", TRACK[:2])], all_off), [])
        self.assertEqual(detect.offnet_runs(TRACK[:3], [True] * 3), [])  # 44 m < 60 m


if __name__ == "__main__":
    unittest.main()
