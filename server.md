Server
======

Running a local server
----------------------

[Clone the server](https://github.com/tchx84/turtleblocksjs-server) and
[change the api key](https://github.com/tchx84/turtleblocksjs-server/blob/master/settings.py#L26)
to your TurtleJS key.

Install apache and turtleblocksjs.

Setup a link to /var/www/html
```
sudo apt-get install apache2
cd /var/www
sudo ln -s /home/path/to/app/ html
```

Then, enable the 'proxy' modules in apache.
```
cd /etc/apache2/mods-enabled 
sudo ln -s ../mods-available/proxy* . 
sudo ln -s ../mods-available/xml2enc.load .
sudo ln -s ../mods-available/slotmem_* .
```

Remove the alias module.
```
sudo unlink alias.conf
sudo unlink alias.load
```

Apache TurtleJS Config
----------------------

Copy this into `/etc/apache2/sites-enabled/turtlejs.conf`

```
<VirtualHost *:80 *:443>
    DocumentRoot /var/www/html

    ProxyPreserveHost On
    ProxyPass /server http://127.0.0.1:3000
    ProxyPassReverse /server http://127.0.0.1:3000

    <Location /server>
        Order allow,deny
        Allow from all
    </Location>

</Virtualhost>
```
Then, restart apache.
```sudo service apache2 restart```

Recommended HTTP Security Headers (Apache)
------------------------------------------

Enable `mod_headers` so Apache sends baseline security headers on static responses:

```
sudo a2enmod headers
```

Inside your `<VirtualHost>` block, add:

```
    Header always set X-Content-Type-Options "nosniff"
    Header always set X-Frame-Options "SAMEORIGIN"
    Header always set Referrer-Policy "strict-origin-when-cross-origin"
```

Inside the HTTPS virtual host (`<VirtualHost *:443>`) only (never on plain HTTP), also add:

```
    Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains"
```

After enabling `mod_headers` and updating the virtual host, test the config and restart Apache:

```
sudo apache2ctl configtest && sudo service apache2 restart
```

Before enforcing a `Content-Security-Policy` header, start in `Content-Security-Policy-Report-Only` mode: `index.html` still contains inline `onload`/`onclick` handlers, plugins execute via `blob:` URLs (see issue `#7046`), and external stylesheets are loaded from CDNs (`code.jquery.com` and `cdnjs.cloudflare.com`).

*(Note: when running the Node/Express server in `index.js`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `X-Powered-By` removal are applied automatically, and `Strict-Transport-Security` is emitted on direct HTTPS requests when `NODE_ENV=production`.)*

Now, you need to run the TurtleJS server.

```
cd /home/path/to/server/ 
./server.py
```
If everything is ok in your browser you should able to access to
<pre>localhost</pre> and see TurtleJS instance.
