Hi,

we paid somebody to test the security of the file server, and they found a hole.

The server shows `/srv/share`. Their report has a screenshot of `salaries.csv`, which is in `/srv/share-internal` on the same disk. They say that they got it with nothing but a browser and a link. Nobody outside the company may ever see that folder.

They did not write down the link. They did write that they tried the usual things too, such as `/etc/passwd` and the home folders, and that all of those were refused with 403.

Please close this today. But please be careful with the files that are really shared. There are thousands, the customers name them as they like, and all the links we have sent out must keep working.
