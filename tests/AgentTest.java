import java.nio.file.*;
import java.time.*;
import java.util.concurrent.atomic.AtomicInteger;

public class AgentTest {
    private static int checks;
    static void check(boolean ok,String issue) {
        if (!ok) throw new AssertionError(issue);
        checks++;
    }
    static final LocalDate DAY=WeatherAgent.START;
    static String sample(String code,String mm) {
        return "time,temperature_2m (°C),precipitation_probability (%),precipitation (mm),weather_code (wmo code)\n"
          +DAY+"T08:00,2,20,5.5,0\n"+DAY+"T09:00,4,95,0,2\n"+DAY+"T10:00,6,95,0,"+code+"\n"
          +DAY+"T11:00,8,95,"+mm+",61\n"+DAY+"T12:00,7,95,4,63\n";
    }
    static Forecast.Mode mode(String code,String mm){return Forecast.parse(sample(code,mm)).morning(DAY).mode();}
    static final class FakeClock extends Clock {
        Instant time=DAY.atTime(23,30).atZone(Forecast.ZONE).toInstant();
        void add(int minutes){time=time.plusSeconds(60L*minutes);}
        public ZoneId getZone(){return Forecast.ZONE;}
        public Clock withZone(ZoneId zone){return this;}
        public Instant instant(){return time;}
    }
    public static void main(String[] args) {
        check(mode("0","0")==Forecast.Mode.ROOM,"早于上课和晚于下课的雨不应触发，概率不能单独触发");
        check(mode("3","0.1")==Forecast.Mode.ONLINE,"最后一节课降水");
        check(mode("51","0")==Forecast.Mode.ONLINE,"毛毛雨");
        check(mode("95","0")==Forecast.Mode.ONLINE,"雷雨");
        check(mode("71","0")==Forecast.Mode.ONLINE,"降雪");
        check(mode("","0")==Forecast.Mode.UNKNOWN,"天气代码缺失");
        check(mode("0","NaN")==Forecast.Mode.UNKNOWN,"降水缺失");
        check(mode("100","-1")==Forecast.Mode.UNKNOWN,"无效数字");
        check(mode("61","NaN")==Forecast.Mode.ONLINE,"有降雨证据时先安排线上");
        check(Forecast.parse(sample("0","0")).morning(DAY.plusDays(1)).mode()==Forecast.Mode.UNKNOWN,"未预报日期");
        check(WeatherAgent.unit(DAY)==0&&WeatherAgent.unit(DAY.plusDays(6))==6&&WeatherAgent.unit(DAY.plusDays(7))==0,"课程循环");
        FakeClock clock=new FakeClock();
        AtomicInteger calls=new AtomicInteger();
        WeatherAgent agent=new WeatherAgent(Path.of("build","test-forecast.csv"),clock,()->switch (calls.incrementAndGet()) {
            case 1 -> sample("0","0");
            case 2,3 -> sample("55","0.5");
            case 4 -> sample("0","0").replace(DAY.toString(),DAY.plusDays(1).toString());
            default -> throw new IllegalStateException("测试模拟断网");
        });
        agent.refresh(false);
        String json=agent.json();
        check(json.split("\"hour\"").length==22&&json.split("\"date\"").length==8,"7 天和 21 节课");
        check(json.contains("\"mode\":\"ROOM\""),"晴天");
        clock.add(14); agent.refresh(false);check(calls.get()==1,"15 分钟前不重复查询");
        clock.add(1);agent.refresh(false);check(calls.get()==2&&agent.json().contains("ONLINE"),"15 分钟复查切换");
        clock.add(14);agent.refresh(true);check(calls.get()==3,"手动刷新");
        clock.add(1);agent.refresh(false);check(calls.get()==4&&agent.json().contains("2026-12-23")&&!agent.json().contains("2026-12-16"),"零点滚动");
        clock.add(15);agent.refresh(false);check(agent.json().contains("cache"),"断网短期缓存");
        clock.add(3);agent.refresh(false);check(calls.get()==6,"3 分钟后重试");
        clock.add(102);check(agent.json().contains("offline")&&!agent.json().contains("ROOM"),"缓存过期不得误报晴天");
        agent.stop();
        System.out.println("PASS "+checks+" checks");
    }
}
