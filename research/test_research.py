import unittest
import tempfile
import json
from pathlib import Path

import numpy as np
import pandas as pd

from filings import retrieve
from pipeline import features, targets, ingest


class ResearchTests(unittest.TestCase):
    def test_forward_target(self):
        r=pd.Series(np.zeros(41))
        r[20]=-.06
        self.assertEqual(targets(r).event.tolist(),[1]*20+[0])

    def test_causal_features(self):
        r=pd.Series(np.random.default_rng(1).normal(0,.01,200))
        changed=r.copy()
        changed[101:]=.09
        pd.testing.assert_frame_equal(features(r,r).iloc[:101],features(changed,changed).iloc[:101])

    def test_revisions_and_dates(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder=Path(tmp)
            source=folder/"local.json"
            obs=[dict(date=str(d.date()),value=.001) for d in pd.bdate_range("2018-01-01",periods=1001)]
            def run():
                source.write_text(json.dumps(dict(source={},series=[dict(name="Test",observations=obs,
                   sourceUrl="fixture",downloadSha256="fixture")])))
                return ingest(source,folder)[0]
            self.assertEqual(run().iloc[0,0],.001)
            obs[0]["value"]=.003
            self.assertEqual(run().iloc[0,0],.003)
            obs[0]=obs[1]
            with self.assertRaises(ValueError):
                run()

    def test_retrieval(self):
        docs=[dict(text=" ".join([phrase]*200),form="10-K") for phrase in
              ["cost of insurance claims increased", "supply chain risk affected deliveries", "foreign currency translation losses"]]
        hits=retrieve(docs,"supply chain risk")
        self.assertTrue(hits)
        self.assertIn(hits[0]["excerpt"],docs[1]["text"])
        self.assertEqual(retrieve(docs,"asteroid"),[])


if __name__=="__main__":
    unittest.main()
