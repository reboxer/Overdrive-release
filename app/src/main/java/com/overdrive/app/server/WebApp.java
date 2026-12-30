package com.overdrive.app.server;

import com.overdrive.app.config.UnifiedConfigManager;

import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.zip.GZIPInputStream;

/**
 * The React Native interface for browsers (app-rn/web), in place of the classic pages while
 * appearance.reactNative is on. One page opens at every address and asks for the sign-in itself, so none of
 * this needs a session: it holds no data.
 */
final class WebApp {
    private static final String FILES = "/app/";
    /** What this browser asked for with ?ui=classic or ?ui=new. */
    private static final String COOKIE = "od_ui";
    private static final Pattern PAGE = Pattern.compile("/[a-z0-9-]*(\\.html)?");
    /** One word like a page, but not one of its own. */
    private static final Set<String> OTHERS = new HashSet<>(Arrays.asList(
            "/status", "/ws", "/dashboard-builder", "/dashboard-builder.html"));
    /** Packed by app/build.gradle.kts; ".gz" itself would be unpacked by the Android build. */
    private static final String PACKED = ".gzip";

    private WebApp() {}

    static boolean enabled() {
        try {
            return UnifiedConfigManager.getAppearance().optBoolean("reactNative", false);
        } catch (Exception e) {
            return false;
        }
    }

    /**
     * Answers when the request is for this interface; false leaves it to the classic pages.
     *
     * @param carScreen the car's own WebView, which keeps the classic pages
     */
    static boolean serve(OutputStream out, File webRoot, String target, String cookies,
                         String acceptEncoding, boolean carScreen) throws Exception {
        int q = target.indexOf('?');
        String path = q < 0 ? target : target.substring(0, q);
        String query = q < 0 ? "" : target.substring(q + 1);
        File app = new File(webRoot, "app");
        boolean gzip = acceptEncoding != null && acceptEncoding.contains("gzip");
        if (path.startsWith(FILES)) {
            // Their names change with their content.
            if (path.contains("..") || !send(out, new File(app, path.substring(FILES.length())), gzip,
                    "Cache-Control: public, max-age=31536000, immutable\r\nX-Content-Type-Options: nosniff\r\n")) {
                HttpResponse.sendError(out, 404, "Not Found");
            }
            return true;
        }
        boolean worker = path.equals("/sw.js");
        if (!worker && !isPage(path)) return false;
        String asked = worker ? null : askedFor(query);
        if (asked != null) {
            out.write(("HTTP/1.1 302 Found\r\nLocation: " + withoutUi(path, query) + "\r\n"
                    + "Set-Cookie: " + COOKIE + "=" + asked + "; Path=/; Max-Age=31536000; SameSite=Lax\r\n"
                    + "Cache-Control: no-store\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
                    .getBytes(StandardCharsets.UTF_8));
            out.flush();
            return true;
        }
        if (!wanted(cookies, carScreen) || !enabled()) return false;
        return send(out, new File(app, worker ? "sw.js" : "index.html"), gzip,
                "Cache-Control: no-store, no-cache, must-revalidate, max-age=0\r\n" + HttpResponse.SECURITY_HEADERS);
    }

    static boolean isPage(String path) {
        return PAGE.matcher(path).matches() && !OTHERS.contains(path);
    }

    /** Whether this browser takes the new interface when the car has it on. */
    static boolean wanted(String cookies, boolean carScreen) {
        for (String cookie : (cookies == null ? "" : cookies).split(";")) {
            String c = cookie.trim();
            if (c.equals(COOKIE + "=classic")) return false;
            if (c.equals(COOKIE + "=new")) return true;
        }
        return !carScreen;
    }

    private static String askedFor(String query) {
        for (String pair : query.split("&")) {
            if (pair.equals("ui=classic")) return "classic";
            if (pair.equals("ui=new")) return "new";
        }
        return null;
    }

    static String withoutUi(String path, String query) {
        StringBuilder rest = new StringBuilder();
        for (String pair : query.split("&")) {
            if (pair.isEmpty() || pair.startsWith("ui=")) continue;
            rest.append(rest.length() == 0 ? '?' : '&').append(pair);
        }
        return path + rest;
    }

    /** False when there is no such file, packed or not. */
    private static boolean send(OutputStream out, File file, boolean gzip, String headers) throws Exception {
        File packed = new File(file.getPath() + PACKED);
        boolean unpack = packed.isFile() && !gzip;
        File source = packed.isFile() ? packed : file;
        if (!source.isFile()) return false;
        try (InputStream raw = new FileInputStream(source);
             InputStream in = unpack ? new GZIPInputStream(raw) : raw) {
            out.write(("HTTP/1.1 200 OK\r\nContent-Type: " + type(file.getName()) + "\r\n"
                    + (unpack ? "" : "Content-Length: " + source.length() + "\r\n")
                    + (source == packed ? "Vary: Accept-Encoding\r\n" : "")
                    + (source == packed && !unpack ? "Content-Encoding: gzip\r\n" : "")
                    + headers + "Connection: close\r\n\r\n").getBytes(StandardCharsets.UTF_8));
            byte[] buffer = new byte[16384];
            for (int n; (n = in.read(buffer)) != -1; ) out.write(buffer, 0, n);
            out.flush();
        }
        return true;
    }

    private static String type(String name) {
        switch (name.substring(name.lastIndexOf('.') + 1)) {
            case "html": return "text/html; charset=utf-8";
            case "js": return "application/javascript; charset=utf-8";
            case "css": return "text/css; charset=utf-8";
            case "json": return "application/json";
            case "wasm": return "application/wasm";
            case "webp": return "image/webp";
            case "png": return "image/png";
            case "svg": return "image/svg+xml";
            case "woff2": return "font/woff2";
            default: return "application/octet-stream";
        }
    }
}
