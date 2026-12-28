"""Regression tests for the Music Blocks PO converter."""

# This program is free software: you can redistribute it and/or modify
# it under the terms of the GNU Affero General Public License as published by
# the Free Software Foundation, either version 3 of the License, or
# (at your option) any later version.
# This program is distributed in the hope that it will be useful,
# but WITHOUT ANY WARRANTY; without even the implied warranty of
# MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
# GNU Affero General Public License for more details.
# You should have received a copy of the GNU Affero General Public License
# along with this program. If not, see <https://www.gnu.org/licenses/>.

import tempfile
import unittest
from pathlib import Path

from convert_po_to_json import parse_po_file


class TestPoContinuations(unittest.TestCase):
    def parse(self, text):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "es.po"
            path.write_text(text, encoding="utf-8")
            return parse_po_file(path)

    def test_wrapped_fields_preserve_header_and_escapes(self):
        catalog = self.parse(
            'msgid ""\nmsgstr ""\n"Language: es\\n"\n\n'
            'msgid ""\n"Play "\n"again"\n'
            'msgstr ""\n"Reproducir "\n"\\\"otra vez\\\"\\n"\n'
            'msgid "Stop"\nmsgstr ""'
        )
        self.assertEqual(catalog, {
            "": "",
            "Play again": 'Reproducir "otra vez"\n',
            "Stop": "Stop",
        })

    def test_wrapped_translation_does_not_fall_back_to_english(self):
        catalog = self.parse(
            'msgid "Play"\nmsgstr ""\n"Reproducir"\n\n'
            'msgid "Stop"\nmsgstr "Parar"\n'
        )
        self.assertEqual(catalog, {"Play": "Reproducir", "Stop": "Parar"})

    def test_validate_solfege_after_last_continuation(self):
        catalog = self.parse(
            'msgid "ti la sol fa mi re do"\n'
            'msgstr "si la sol "\n"fa mi re do"'
        )
        self.assertEqual(catalog["ti la sol fa mi re do"], "si la sol fa mi re do")
