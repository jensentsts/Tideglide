#include "game.hpp"
#include <cwchar>

namespace tide {
static V catmull(V a, V b, V c, V d, float t) {
    return (b*2 + (c-a)*t + (a*2-b*5+c*4-d)*(t*t) + (b*3-a-c*3+d)*(t*t*t))*.5f;
}
static float wrapS(float s, float length) {
    s = std::fmod(s, length);
    return s < 0 ? s+length : s;
}
static Course build(int id, const wchar_t* name, const wchar_t* english,
                    const wchar_t* setting, float width, float gold, float silver,
                    float bronze, const std::vector<V>& keys) {
    Course c{};
    c.id=id; c.name=name; c.english=english; c.setting=setting;
    c.width=width; c.gold=gold; c.silver=silver; c.bronze=bronze;
    std::vector<V> dense;
    std::vector<float> arc;
    const int n=(int)keys.size();
    constexpr float scales[]={2.78f,2.48f,2.36f};
    std::vector<V> shore(n);
    for(int i=0;i<n;i++) {
        const bool fixed=i==0||(id==1&&i>=4&&i<=9);
        const V smooth=keys[(i+n-1)%n]+keys[(i+1)%n]-keys[i]*2;
        shore[i]=(keys[i]+smooth*(fixed?0.f:.23f))*scales[id];
    }
    for(int i=0;i<n;i++) for(int j=0;j<40;j++)
        dense.push_back(catmull(shore[(i+n-1)%n], shore[i], shore[(i+1)%n], shore[(i+2)%n], j/40.f));
    dense.push_back(shore.front());
    arc.push_back(0);
    for(size_t i=1;i<dense.size();i++) arc.push_back(arc.back()+len(dense[i]-dense[i-1]));
    c.length=arc.back();
    int count=std::max(64,(int)std::ceil(c.length/4));
    c.lo=c.hi=keys.front();
    for(int i=0;i<count;i++) {
        float s=c.length*i/count;
        size_t j=std::upper_bound(arc.begin(),arc.end(),s)-arc.begin()-1;
        V p=mix(dense[j],dense[j+1],(s-arc[j])/(arc[j+1]-arc[j]));
        c.points.push_back(p);
        c.lo={std::min(c.lo.x,p.x),std::min(c.lo.z,p.z)};
        c.hi={std::max(c.hi.x,p.x),std::max(c.hi.z,p.z)};
    }
    return c;
}
std::vector<Course> makeCourses() {
    return {
        build(0,L"灯塔湾",L"BEACON BAY",L"开阔海湾 · 连续缓弯",18.8f,73,86,107,
          {{0,0},{3,-88},{44,-160},{131,-183},{210,-130},{240,-49},{208,13},{131,56},{83,124},{10,128},{-25,74}}),
        build(1,L"赤礁峡",L"EMBER NARROWS",L"狭水航道 · 赤礁双线",15.5f,86,102,127,
          {{0,0},{-7,-81},{-54,-152},{-31,-225},{46,-251},{112,-218},{101,-152},{151,-122},{214,-148},{262,-105},{242,-16},{180,46},{107,43},{55,105},{-11,95},{-26,48}}),
        build(2,L"极光港",L"AURORA SOUND",L"极夜群岛 · 高速回头弯",17.4f,83,99,123,
          {{0,0},{6,-89},{52,-149},{35,-224},{90,-279},{175,-260},{217,-196},{287,-177},{306,-110},{257,-69},{190,-95},{140,-75},{153,-12},{193,51},{142,118},{55,127},{-18,77}})
    };
}
Sample Course::at(float s) const {
    float u=wrapS(s,length)/length*(float)points.size();
    int n=(int)points.size(), k=std::min(n-1,(int)u);
    float t=u-k;
    V p=mix(points[k],points[(k+1)%n],t);
    V f=unit(mix(unit(points[(k+1)%n]-points[(k+n-1)%n]),unit(points[(k+2)%n]-points[k]),t));
    float w=width + 1.6f*std::sin(2*pi*u/n*3+id)*std::sin(2*pi*u/n*2+.7f);
    return {p,f,w};
}
Near Course::nearest(V p) const {
    float best=1e20f, u=0;
    const int n=(int)points.size();
    for(int i=0;i<n;i++) {
        V a=points[i], d=points[(i+1)%n]-a;
        float t=sat(dot(p-a,d)/dot(d,d));
        V v=p-(a+d*t);
        float dd=dot(v,v);
        if(dd<best) {best=dd; u=i+t;}
    }
    float s=wrapS(u/n*length,length);
    Sample f=at(s);
    return {s,dot(p-f.p,right(f.f)),std::sqrt(best),f};
}
Boat interpolate(const Boat& a,const Boat& b,float t) {
    Boat o=b;
    o.p=mix(a.p,b.p,t); o.yaw=angleMix(a.yaw,b.yaw,t); o.travel=angleMix(a.travel,b.travel,t);
    o.bank=mix(a.bank,b.bank,t); o.speed=mix(a.speed,b.speed,t); o.jet=mix(a.jet,b.jet,t);
    return o;
}
bool sampleGhost(const Record& r,float t,Boat& out) {
    if(r.frames.size()<2 || t<r.frames.front().t || t>r.frames.back().t) return false;
    auto b=std::lower_bound(r.frames.begin()+1,r.frames.end(),t,[](const Frame& f,float t0){return f.t<t0;});
    if(b==r.frames.end()) return false;
    const Frame& a=*(b-1);
    // A recovery includes a two-second gap. Hide the ghost during that jump.
    if(b->t-a.t>.3f) return false;
    float k=sat((t-a.t)/std::max(.0001f,b->t-a.t));
    out.p=mix(V{a.x,a.z},V{b->x,b->z},k);
    out.yaw=angleMix(a.yaw,b->yaw,k); out.bank=mix(a.bank,b->bank,k);
    return true;
}
void Trial::capture() {
    replay.push_back({time,boat.p.x,boat.p.z,boat.yaw,boat.bank});
}
void Trial::reset(const Course& c) {
    *this=Trial{};
    course=&c;
    Sample start=c.at(0);
    boat.p=start.p; boat.yaw=boat.travel=angle(start.f);
    prev=boat; capture();
}
unsigned Trial::recover() {
    if(!course || finished || time-rescueTime<.55f) return 0;
    station=safeS; lapDistance=safeDistance;
    auto f=course->at(safeS);
    time+=2; rescuePenalty+=2; rescueTime=time;
    boat={}; boat.p=f.p; boat.speed=0; boat.yaw=boat.travel=angle(f.f);
    prev=boat; banked=0; offTime=outside=0; chain++; wake.clear(); capture();
    return Recovered;
}
unsigned Trial::tick(const Input& in,float dt) {
    if(finished) return 0;
    prev=boat;
    time+=dt;
    unsigned events=0;
    float gas=sat(in.gas), brake=sat(in.brake);
    float steer=limit(in.steer,-1,1);
    float response=std::abs(steer)<.025f ? 23.f : (steer*boat.steer<0 ? 24.f : 17.f);
    boat.steer=mix(boat.steer,steer,ease(response,dt));
    bool sliding=in.drift && boat.speed>8 && brake<.7f;
    boat.slide=mix(boat.slide,sliding?1.f:0.f,ease(sliding?9.f:8.f,dt));
    if(sliding) {
        banked=std::min(.58f,banked+dt*.40f*std::abs(boat.steer)*boat.slide*sat(boat.speed/23));
    } else if(banked>0) {
        if(banked>=.065f) { charge=sat(charge+banked); driftTime=time; events|=DriftBanked; }
        banked=0;
    }
    if(!in.boost) boostLocked=false;
    bool boosting=in.boost && !boostLocked && brake<.12f && charge>.001f;
    if(boosting && boat.jet<.045f) events|=BoostOn;
    if(boosting) {
        charge=std::max(0.f,charge-dt*.34f);
        if(charge<=.001f) boostLocked=true;
    } else charge=std::min(1.f,charge+dt/12.f);
    boat.jet=mix(boat.jet,boosting?1.f:0.f,ease(boosting?11.f:5.5f,dt));
    float power=std::max(gas,boosting?1.f:0.f)*(1-brake);
    float cap=(boosting?46.f:32.f)*(1-.075f*boat.slide)*(1-.43f*outside);
    if(power>.001f && boat.speed<cap)
        boat.speed=std::min(cap,boat.speed+dt*power*(boosting?31.f:20.f)*(1-.66f*boat.speed/cap));
    if(boat.speed>cap) boat.speed=mix(boat.speed,cap,ease(outside>.15f?2.7f:1.25f,dt));
    boat.speed=std::max(0.f,boat.speed-dt*((1-power)*(2.6f+.062f*boat.speed)+brake*24));
    boat.thrust=mix(boat.thrust,power,ease(9,dt));
    float yawRate=(1.26f+.15f*sat(boat.speed/30))*(.20f+.80f*sat(boat.speed/8));
    yawRate*=1+.59f*boat.slide;
    boat.yaw=wrapAngle(boat.yaw+yawRate*boat.steer*dt);
    float slipTarget=boat.yaw-boat.steer*boat.slide*.19f*sat(boat.speed/18);
    boat.travel=angleMix(boat.travel,slipTarget,ease(mix(11.f,3.5f,boat.slide),dt));
    boat.travel=wrapAngle(boat.travel);
    boat.bank=mix(boat.bank,-boat.steer*(.15f+.22f*boat.slide)*sat(boat.speed/18),ease(7.5f,dt));
    boat.p=boat.p+forward(boat.travel)*(boat.speed*dt);
    auto near=course->nearest(boat.p);
    const bool out=near.distance>near.frame.width+(offTime>0?0.f:.45f);
    outside=sat((near.distance-near.frame.width)/8.f);
    offTime=out?offTime+dt:0;
    const float delta=std::remainder(near.s-station,course->length);
    if(!out && std::abs(delta)<=1.f+5.f*len(boat.p-prev.p)) lapDistance+=delta;
    station=near.s;
    if(!out && std::abs(std::remainder(station,course->length))<8.f) {
        const auto stripe=course->at(0);
        const float a=dot(prev.p-stripe.p,stripe.f), b=dot(boat.p-stripe.p,stripe.f);
        if(a<=0 && b>0) {
            const V hit=mix(prev.p,boat.p,-a/(b-a));
            if(std::abs(dot(hit-stripe.p,right(stripe.f)))<=stripe.width+.45f) {
                if(lapDistance>=.82f*course->length) {finished=true; events|=Finish; capture();}
                lapDistance=near.s<8.f?near.s:0.f;
            }
        }
    }
    if(near.distance<near.frame.width-1.8f) {safeS=near.s; safeDistance=lapDistance;}
    if(!finished && offTime>=3.f) events|=recover();
    sampleTime+=dt; wakeTime+=dt;
    if(!finished && sampleTime>=1.f/15) {
        sampleTime=std::fmod(sampleTime,1.f/15);
        if(time>replay.back().t+.001f && replay.size()<200000) capture();
    }
    if(wakeTime>=1.f/32) {
        wakeTime=std::fmod(wakeTime,1.f/32);
        wake.push_back({boat.p,boat.yaw,boat.bank,boat.jet,boat.slide,boat.speed,time,chain});
        if(wake.size()>68) wake.erase(wake.begin());
    }
    return events;
}
std::wstring clockText(float t,bool millis) {
    if(t<0 || !std::isfinite(t)) return L"--:--.--";
    int ms=(int)std::lround(std::min(t,36000.f)*1000);
    wchar_t buf[40];
    if(millis) std::swprintf(buf,40,L"%02d:%02d.%03d",ms/60000,(ms/1000)%60,ms%1000);
    else std::swprintf(buf,40,L"%02d:%02d.%02d",ms/60000,(ms/1000)%60,(ms%1000)/10);
    return buf;
}
}
