import java.net.URI;
import java.net.http.*;
import java.nio.file.*;
import java.time.*;
import java.util.*;
import java.io.IOException;
import java.util.concurrent.*;
import java.util.function.Supplier;
import static java.nio.charset.StandardCharsets.UTF_8;

final class WeatherAgent {
    static final LocalDate START = LocalDate.of(2026,12,16);
    static final String URL = "https://api.open-meteo.com/v1/forecast?latitude=30.2741&longitude=120.1551"
            + "&hourly=temperature_2m,precipitation_probability,precipitation,weather_code&timezone=Asia%2FShanghai&forecast_days=7&format=csv";
    private static final Duration MAX_AGE=Duration.ofHours(2);
    private static final Forecast EMPTY=new Forecast(Map.of());
    private final Path cache;
    private final Clock clock;
    private final Supplier<String> fetch;
    private final ScheduledExecutorService timer=Executors.newSingleThreadScheduledExecutor();
    private record Update(Forecast data, Instant success, Instant attempt, boolean failed, boolean busy) {}
    private volatile Update state=new Update(EMPTY,null,null,false,false);

    WeatherAgent(Path cache, Clock clock, Supplier<String> fetch) {
        this.cache=cache;
        this.clock=clock.withZone(Forecast.ZONE);
        this.fetch=fetch;
        if (Files.isRegularFile(cache)) {
            try {
                Instant saved=Files.getLastModifiedTime(cache).toInstant();
                if (usable(saved,clock.instant())) state=new Update(Forecast.parse(Files.readString(cache)),saved,null,true,false);
            } catch (Exception e) { System.err.println("缓存不可用，等待联网更新"); }
        }
    }
    static Supplier<String> source() {
        HttpClient client=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(7)).build();
        HttpRequest request=HttpRequest.newBuilder(URI.create(URL)).timeout(Duration.ofSeconds(14)).GET().build();
        return () -> {
            try {
                HttpResponse<String> response=client.send(request,HttpResponse.BodyHandlers.ofString(UTF_8));
                if (response.statusCode()!=200) throw new IOException("HTTP "+response.statusCode());
                return response.body();
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new IllegalStateException(e);
            } catch (IOException e) { throw new IllegalStateException(e); }
        };
    }
    void start() { timer.scheduleWithFixedDelay(()->refresh(false),0,15,TimeUnit.SECONDS); }
    void stop() { timer.shutdownNow(); }
    private static boolean usable(Instant time,Instant now) {
        return time!=null && !time.isAfter(now) && Duration.between(time,now).compareTo(MAX_AGE)<0;
    }
    private static boolean sameDay(Instant one,Instant two) {
        return one.atZone(Forecast.ZONE).toLocalDate().equals(two.atZone(Forecast.ZONE).toLocalDate());
    }
    synchronized void refresh(boolean manual) {
        Update old=state;
        Instant now=clock.instant();
        int interval=manual ? 10 : old.failed ? 180 : 900;
        if (old.attempt!=null && sameDay(old.attempt,now) && !now.isBefore(old.attempt)
                && now.isBefore(old.attempt.plusSeconds(interval))) return;
        state=new Update(old.data,old.success,now,old.failed,true);
        try {
            String csv=fetch.get();
            Forecast data=Forecast.parse(csv);
            LocalDate today=LocalDate.now(clock);
            boolean partial=false;
            int valid=0;
            for (int i=0;i<Forecast.DAYS;i++) {
                var morning=data.morning(today.plusDays(i));
                if (morning.mode()!=Forecast.Mode.UNKNOWN) valid++;
                if (!morning.slots().stream().allMatch(Forecast.Slot::complete)) partial=true;
            }
            if (valid==0) throw new IllegalArgumentException("本周数据缺失");
            state=new Update(data,clock.instant(),now,false,false);
            try { Files.writeString(cache,csv); }
            catch (IOException e) { System.err.println("天气缓存写入失败 "+e); }
            System.out.println(now+" 天气更新完成，覆盖 "+valid+" 天"+(partial?"，部分时段数据不全":""));
        } catch (RuntimeException e) {
            state=new Update(old.data,old.success,now,true,false);
            System.err.println(now+" 天气更新失败 "+e);
        }
    }
    static int unit(LocalDate day) {
        return Math.floorMod(day.toEpochDay()-START.toEpochDay(),Forecast.DAYS);
    }
    String json() {
        Update s=state;
        Instant now=clock.instant();
        boolean ok=usable(s.success,now);
        Forecast data=ok ? s.data : EMPTY;
        String status=ok ? (s.failed ? "cache" : "live") : (s.busy || s.attempt==null ? "loading" : "offline");
        var days=new StringJoiner(",","[","]");
        LocalDate today=now.atZone(Forecast.ZONE).toLocalDate();
        for(int i=0;i<Forecast.DAYS;i++) {
            LocalDate day=today.plusDays(i);
            var morning=data.morning(day);
            var slots=new StringJoiner(",","[","]");
            for(var t:morning.slots()) {
                slots.add("{\"hour\":"+t.hour()+",\"temp\":"+t.temp()+",\"prob\":"+t.probability()
                        +",\"mm\":"+t.mm()+",\"code\":"+t.code()+"}");
            }
            days.add("{\"date\":\""+day+"\",\"unit\":"+unit(day)+",\"mode\":\""+morning.mode()+"\",\"slots\":"+slots+"}");
        }
        return "{\"status\":\""+status+"\",\"updated\":"+(s.success==null?"null":s.success.toEpochMilli())
                +",\"busy\":"+s.busy+",\"days\":"+days+"}";
    }
}
