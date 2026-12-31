# Event feed

Reads chat messages from a server that never closes the line, and puts them into the inbox.

- The server sends UTF-8 text with one JSON object in each line: `{"id": 7, "from": "guest", "text": "Hello"}`.
- Only `\n` ends a line. Other line breaks, such as U+2028, can be a part of a message.
- An empty line only shows that the server is still there.
- A line that is not valid JSON is skipped and counted. A byte that is not valid UTF-8 becomes `�` and never stops the feed.
- When the connection breaks, half a line is thrown away. The client connects again with the id of the last message it has, and the server goes on from there.
- When the server closes the line properly, the last message can come without a line break.

`FeedClient(connect, inbox).run()` does all of this. `connect(last_id)` returns something that gives pieces of `bytes` and raises `ConnectionError` when the connection breaks.

Run the tests with `python3 -m unittest`.
