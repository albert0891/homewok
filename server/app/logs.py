"""Show the server's own log lines in the terminal.

Python only prints warnings unless told otherwise. This adds the INFO lines from
`app`, such as the one each Gemini call writes, and leaves the libraries' own INFO
lines out.
"""

import logging


def show_logs() -> None:
    logging.basicConfig(format="%(levelname)s:  %(message)s")
    logging.getLogger("app").setLevel(logging.INFO)
