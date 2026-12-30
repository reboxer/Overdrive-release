package com.overdrive.app.server;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.zip.GZIPOutputStream;

public class WebAppTest {
    private static final byte[] SCRIPT = "console.log('hello')".getBytes(StandardCharsets.UTF_8);

    @Rule public TemporaryFolder folder = new TemporaryFolder();

    @Test public void onlyPageAddressesOpenIt() {
        for (String page : new String[]{"/", "/login.html", "/vehicle-control", "/about.html"}) {
            assertTrue(page, WebApp.isPage(page));
        }
        for (String other : new String[]{"/status", "/ws", "/dashboard-builder", "/dashboard-builder.html",
                "/api/trips", "/shared/core.js", "/manifest.json", "/auth/token"}) {
            assertFalse(other, WebApp.isPage(other));
        }
    }

    @Test public void theCarsOwnScreenAndBrowsersThatAskedKeepTheClassicPages() {
        assertTrue(WebApp.wanted(null, false));
        assertFalse(WebApp.wanted(null, true));
        assertFalse(WebApp.wanted("byd_session=a.b.c; od_ui=classic", false));
        assertTrue(WebApp.wanted("od_ui=new", true));
    }

    @Test public void askingForAnInterfaceIsKeptInACookie() throws Exception {
        String reply = text(get("/trips?ui=classic&trip=4", true));
        assertTrue(reply, reply.startsWith("HTTP/1.1 302"));
        assertTrue(reply, reply.contains("Location: /trips?trip=4\r\n"));
        assertTrue(reply, reply.contains("Set-Cookie: od_ui=classic;"));
    }

    @Test public void packedFilesAreSentAsTheBrowserTakesThem() throws Exception {
        File file = new File(folder.getRoot(), "app/assets/a.js.gzip");
        assertTrue(file.getParentFile().mkdirs());
        try (GZIPOutputStream out = new GZIPOutputStream(new FileOutputStream(file))) {
            out.write(SCRIPT);
        }
        byte[] packed = get("/app/assets/a.js", true);
        assertTrue(text(packed).contains("Content-Encoding: gzip\r\n"));
        assertTrue(text(packed).contains("Content-Length: " + file.length() + "\r\n"));
        byte[] plain = get("/app/assets/a.js", false);
        assertFalse(text(plain).contains("Content-Encoding"));
        assertArrayEquals(SCRIPT, Arrays.copyOfRange(plain, plain.length - SCRIPT.length, plain.length));
    }

    @Test public void nothingOutsideItsFolderIsSent() throws Exception {
        try (FileOutputStream out = new FileOutputStream(folder.newFile("secret.js"))) {
            out.write(SCRIPT);
        }
        assertTrue(text(get("/app/../secret.js", true)).startsWith("HTTP/1.1 404"));
        assertTrue(text(get("/app/none.js", true)).startsWith("HTTP/1.1 404"));
    }

    @Test public void otherQueriesStay() {
        assertEquals("/", WebApp.withoutUi("/", "ui=new"));
        assertEquals("/events?a=1&b=2", WebApp.withoutUi("/events", "a=1&ui=new&b=2"));
    }

    private byte[] get(String target, boolean gzip) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        assertTrue(WebApp.serve(out, folder.getRoot(), target, null, gzip ? "gzip, br" : null, false));
        return out.toByteArray();
    }

    private static String text(byte[] reply) {
        return new String(reply, StandardCharsets.ISO_8859_1);
    }
}
