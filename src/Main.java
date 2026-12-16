import com.sun.net.httpserver.*;
import java.awt.Desktop;
import java.io.IOException;
import java.net.*;
import java.nio.file.*;
import java.time.Clock;
import java.util.*;
import java.util.concurrent.*;
import static java.nio.charset.StandardCharsets.UTF_8;

public final class Main {
    private static final Map<String,String> TYPES=Map.of(
        "html","text/html", "css","text/css", "js","text/javascript", "svg","image/svg+xml", "webp","image/webp");
    private static final ExecutorService workers=Executors.newFixedThreadPool(6);
    private static final WeatherAgent agent=new WeatherAgent(Path.of("build","hangzhou.csv"),Clock.systemUTC(),WeatherAgent.source());
    private static HttpServer server;
    private static String host;

    public static void main(String[] args) throws IOException {
        Files.createDirectories(Path.of("build"));
        int port=args.length>0 ? Integer.parseInt(args[0]) : 18121;
        host="127.0.0.1:"+port;
        try {
            server=HttpServer.create(new InetSocketAddress("127.0.0.1",port),0);
        } catch (BindException occupied) {
            if (args.length!=0) throw occupied;
            // 再次双击启动器时，只打开原来的课表。
            var connection=(HttpURLConnection)URI.create("http://"+host+"/api/week").toURL().openConnection();
            connection.setConnectTimeout(1800);
            connection.setReadTimeout(1800);
            connection.setInstanceFollowRedirects(false);
            if (!"Morning".equals(connection.getHeaderField("X-Application"))) throw occupied;
            connection.disconnect();
            browse();
            return;
        }
        server.createContext("/",Main::handle);
        server.setExecutor(workers);
        agent.start();
        server.start();
        System.out.println("晨课已启动 http://"+host+"/");
        if(args.length==0) browse();
    }
    private static void browse() throws IOException {
        if(Desktop.isDesktopSupported() && Desktop.getDesktop().isSupported(Desktop.Action.BROWSE))
            Desktop.getDesktop().browse(URI.create("http://"+host+"/"));
    }
    private static void handle(HttpExchange x) throws IOException {
        try (x) {
            var headers=x.getRequestHeaders();
            if (!host.equals(headers.getFirst("Host"))) { x.sendResponseHeaders(403,-1); return; }
            String path=x.getRequestURI().getPath();
            boolean post=Set.of("/api/refresh","/api/stop").contains(path);
            if (post ? (!x.getRequestMethod().equals("POST") || !"1".equals(headers.getFirst("X-Morning"))
                    || !(("http://"+host).equals(headers.getFirst("Origin")))) : !x.getRequestMethod().equals("GET")) {
                x.sendResponseHeaders(403,-1);
                return;
            }
            var response=x.getResponseHeaders();
            response.set("X-Application","Morning");
            response.set("Cache-Control","no-store");
            response.set("Content-Security-Policy","default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'");
            response.set("X-Content-Type-Options","nosniff");
            if (path.equals("/api/stop")) {
                send(x,"application/json","{}".getBytes(UTF_8));
                new Thread(()->{agent.stop();server.stop(1);workers.shutdown();}).start();
            } else if (path.equals("/api/week") || path.equals("/api/refresh")) {
                if (post) agent.refresh(true);
                send(x,"application/json",agent.json().getBytes(UTF_8));
            } else {
                String name=path.equals("/")?"index.html":path.substring(1);
                String type=TYPES.get(name.substring(name.lastIndexOf('.')+1));
                if (type==null || !name.matches("[A-Za-z0-9_-]+[.][a-z]+")) {x.sendResponseHeaders(404,-1);return;}
                Path file=Path.of("web",name);
                if (Files.isRegularFile(file)) {
                    send(x,type,Files.readAllBytes(file));
                } else try(var bundled=Main.class.getResourceAsStream("/web/"+name)) {
                    if (bundled==null) { x.sendResponseHeaders(404,-1); return; }
                    send(x,type,bundled.readAllBytes());
                }
            }
        }
    }
    private static void send(HttpExchange x,String type,byte[] bytes) throws IOException {
        x.getResponseHeaders().set("Content-Type",type+(type.startsWith("image/")?"":"; charset=utf-8"));
        x.sendResponseHeaders(200,bytes.length);
        try(var out=x.getResponseBody()){out.write(bytes);}
    }
}
