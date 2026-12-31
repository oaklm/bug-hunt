import os
import tempfile
import unittest
from urllib.parse import quote

from share import App


class ShareTestCase(unittest.TestCase):
    def setUp(self):
        place = tempfile.TemporaryDirectory()
        self.addCleanup(place.cleanup)
        self.place = place.name
        self.folder = os.path.join(self.place, "share")
        self.write("share/hello.txt", b"Hello")
        self.write("share/offers/deep/list.csv", b"a,b\n")
        self.write("share-internal/salaries.csv", b"secret")
        self.write("share.old/notes.txt", b"secret")
        self.write("shared", b"secret")
        self.app = App(self.folder)

    def write(self, name, body):
        path = os.path.join(self.place, name)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "wb") as file:
            file.write(body)

    def assertRefused(self, link, app=None):
        response = (app or self.app).handle("GET", link)
        self.assertNotIn(b"secret", response.body, link)
        self.assertNotIn(b"salaries", response.body, link)
        self.assertEqual(response.status, 403, link)

    def assertBody(self, link, body, app=None):
        response = (app or self.app).handle("GET", link)
        self.assertEqual((response.status, response.body), (200, body), link)


class OutsideTest(ShareTestCase):
    def test_folders_and_files_next_to_the_shared_one(self):
        for link in (
            "/../share-internal/salaries.csv",
            "/../share-internal/",
            "/../share-internal",
            "/..%2fshare-internal%2fsalaries.csv",
            "/%2e%2e/share-internal/salaries.csv?download=1",
            "/offers/../../share-internal/salaries.csv",
            "/../share.old/notes.txt",
            "/../shared",
        ):
            self.assertRefused(link)

    def test_symbolic_links_that_lead_out(self):
        os.symlink(os.path.join(self.place, "share-internal"), os.path.join(self.folder, "more"))
        os.symlink(os.path.join(self.place, "shared"), os.path.join(self.folder, "one"))
        self.assertRefused("/more/salaries.csv")
        self.assertRefused("/more")
        self.assertRefused("/one")

    def test_other_ways_to_name_the_shared_folder(self):
        alias = os.path.join(self.place, "alias")
        os.symlink(self.folder, alias)
        for folder in (self.folder + "/", alias, os.path.relpath(self.folder)):
            app = App(folder)
            self.assertBody("/hello.txt", b"Hello", app)
            self.assertRefused("/../share-internal/salaries.csv", app)

    def test_far_away_places_are_still_refused(self):
        self.assertRefused("/../../../../../../../../../../etc/hosts")
        self.assertRefused("/..")


class StillWorksTest(ShareTestCase):
    def test_odd_names(self):
        names = ("v1..v2.txt", "..draft.txt", "...", "offers/..old/a.txt", "share-internal.txt", "100%.txt",
                 "a%2e%2eb.txt", "caf\u00e9 & co.txt", "what?.txt")
        for name in names:
            self.write(f"share/{name}", name.encode())
        for name in names:
            self.assertBody("/" + quote(name), name.encode())

    def test_links_with_dots_that_stay_inside(self):
        self.assertBody("/offers/../hello.txt", b"Hello")
        self.assertBody("/offers/deep/../../hello.txt", b"Hello")

    def test_symbolic_links_that_stay_inside(self):
        os.symlink(os.path.join(self.folder, "offers", "deep"), os.path.join(self.folder, "short"))
        self.assertBody("/short/list.csv", b"a,b\n")

    def test_folders(self):
        for link in ("/", "", "/offers/.."):
            response = self.app.handle("GET", link)
            self.assertEqual(response.status, 200, link)
            self.assertIn(b"hello.txt", response.body, link)
        self.assertIn(b"deep/", self.app.handle("GET", "/offers/").body)

    def test_missing_files(self):
        self.assertEqual(self.app.handle("GET", "/missing.txt").status, 404)
        self.assertEqual(self.app.handle("GET", "/hello.txt/more").status, 404)


if __name__ == "__main__":
    unittest.main()
