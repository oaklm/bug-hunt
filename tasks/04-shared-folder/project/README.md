# Shared folder

A small web server that shows one folder of the disk, read only.

- `App(folder).handle(method, link)` answers a request. `python3 -m share <folder>` serves it on port 8080.
- Every file below the folder can be fetched, whatever its name is. Customers upload them, so some names are odd.
- A folder shows a list of what is in it.
- Nothing outside the folder is ever shown. Such a request gets 403.
- Symbolic links inside the folder may point to other places in it. One that leads out of it gets 403.

Run the tests with `python3 -m unittest`.
