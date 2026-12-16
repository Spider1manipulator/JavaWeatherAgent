import java.time.*;
import java.util.*;

// Open-Meteo 的降水量是截至该整点的前一小时累计值。温度与天气代码取上课时刻。
record Forecast(Map<LocalDateTime, Reading> hours) {
    static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");
    static final int FIRST = 8;
    static final int COUNT = 3;
    static final int DAYS = 7;
    record Reading(Double temperature, Integer probability, Double precipitation, Integer code) {}
    record Slot(int hour, Double temp, Integer probability, Double mm, Integer code) {
        boolean wet() { return (mm != null && mm > 0) || (code != null && code >= 51); }
        boolean complete() { return mm != null && code != null; }
    }
    enum Mode { ONLINE, ROOM, UNKNOWN }
    record Morning(List<Slot> slots) {
        Mode mode() {
            if (slots.stream().anyMatch(Slot::wet)) return Mode.ONLINE;
            return slots.stream().allMatch(Slot::complete) ? Mode.ROOM : Mode.UNKNOWN;
        }
    }
    private static final Reading EMPTY = new Reading(null, null, null, null);
    private static final Set<Integer> CODES = Set.of(0,1,2,3,45,48,51,53,55,56,57,61,63,65,66,67,71,73,75,77,80,81,82,85,86,95,96,99);

    Morning morning(LocalDate date) {
        List<Slot> slots = new ArrayList<>();
        for (int h=FIRST; h<FIRST+COUNT; h++) {
            Reading start=hours.getOrDefault(date.atTime(h,0), EMPTY);
            Reading end=hours.getOrDefault(date.atTime(h+1,0), EMPTY);
            slots.add(new Slot(h, start.temperature, end.probability, end.precipitation, start.code));
        }
        return new Morning(List.copyOf(slots));
    }

    private static Double number(String value, double min, double max) {
        try {
            double n=Double.parseDouble(value);
            return n >= min && n <= max ? n : null;
        } catch (NumberFormatException e) { return null; }
    }
    private static Integer integer(String value) {
        Double n=number(value,0,100);
        return n == null || n != Math.rint(n) ? null : n.intValue();
    }
    static Forecast parse(String csv) {
        Map<LocalDateTime,Reading> hours=new HashMap<>();
        boolean header=false;
        for (String line: csv.split("\\R")) {
            if (line.isBlank()) continue;
            if (!header) {
                header=line.matches("time,temperature_2m[^,]*,precipitation_probability[^,]*,precipitation[^,]*,weather_code[^,]*");
                continue;
            }
            String[] v=line.split(",",-1);
            if (v.length!=5) continue;
            LocalDateTime time=LocalDateTime.parse(v[0]);
            Integer code=integer(v[4]);
            hours.put(time,new Reading(number(v[1],-80,65), integer(v[2]), number(v[3],0,2000),
                    code!=null && CODES.contains(code) ? code:null));
        }
        if (hours.isEmpty()) throw new IllegalArgumentException("未读到有效的逐小时预报");
        return new Forecast(Map.copyOf(hours));
    }
}
