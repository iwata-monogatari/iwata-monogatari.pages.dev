import unittest

from scripts import release_guard as guard


class NetworkContentTest(unittest.TestCase):
    def test_only_exact_middleware_output_is_removed(self):
        paths = ["/", "/blog/example"]
        nav = guard.network_markup([{"url": path} for path in paths])
        self.assertNotEqual(nav["/"], nav["/blog/example"])
        source = "<head></head><body><article>磐田</article></body>"
        for path in paths:
            block = nav[path]
            css = '<link rel="stylesheet" href="/_network-directory.css">'
            live = source.replace("</head>", css + "</head>").replace("</body>", block + "</body>")
            self.assertEqual(guard.remove_network_markup(live, block), source)
            self.assertEqual(guard.remove_network_markup(source, block), source)
            for edited in (
                live.replace("磐田</article>", "別の記事</article>"),
                live.replace(block, block * 2),
                live.replace(block, block.replace("<h2>", "<h2>変更", 1)),
                live.replace(css, ""),
                live.replace("</body>", "<p>extra</p></body>"),
            ):
                self.assertNotEqual(
                    guard.content_sha256_text(guard.remove_network_markup(edited, block)),
                    guard.content_sha256_text(source),
                )


if __name__ == "__main__":
    unittest.main()
