#pragma once
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <string>
#include <vector>

namespace tide {
constexpr float pi = 3.14159265359f;
constexpr float step = 1.f / 120.f;
struct V {
    float x = 0, z = 0;
    V operator+(V b) const { return {x + b.x, z + b.z}; }
    V operator-(V b) const { return {x - b.x, z - b.z}; }
    V operator*(float s) const { return {x * s, z * s}; }
    V operator/(float s) const { return {x / s, z / s}; }
};
inline float dot(V a, V b) { return a.x * b.x + a.z * b.z; }
inline float len(V v) { return std::sqrt(dot(v, v)); }
inline V unit(V v) { return v / std::max(.00001f, len(v)); }
inline V right(V v) { return {-v.z, v.x}; }
inline V forward(float a) { return {std::sin(a), -std::cos(a)}; }
inline float angle(V v) { return std::atan2(v.x, -v.z); }
inline float limit(float x, float a, float b) { return std::max(a, std::min(x, b)); }
inline float sat(float x) { return limit(x, 0, 1); }
inline float mix(float a, float b, float t) { return a + (b-a)*t; }
inline V mix(V a, V b, float t) { return a + (b-a)*t; }
inline float wrapAngle(float a) { return std::remainder(a, 2*pi); }
inline float angleMix(float a, float b, float t) { return a + wrapAngle(b-a)*t; }
inline float ease(float rate, float dt) { return 1 - std::exp(-rate*dt); }
struct Sample { V p, f; float width; };
struct Near { float s, side, distance; Sample frame; };
struct Course {
    int id;
    const wchar_t *name, *english, *setting;
    float length = 0, width, gold, silver, bronze;
    std::vector<V> points;
    V lo, hi;
    Sample at(float s) const;
    Near nearest(V p) const;
};
std::vector<Course> makeCourses();
struct Input { float steer = 0, gas = 0, brake = 0; bool drift = false, boost = false; };
struct Boat {
    V p;
    float yaw = 0, travel = 0, speed = 0, steer = 0, slide = 0, bank = 0, thrust = 0, jet = 0;
};
Boat interpolate(const Boat& a, const Boat& b, float t);
struct Frame { float t, x, z, yaw, bank; };
struct Record { float time = 0; std::vector<Frame> frames; };
bool sampleGhost(const Record& r, float t, Boat& out);
enum Event : unsigned { Recovered = 2, DriftBanked = 4, Finish = 8, BoostOn = 16 };
struct Wake { V p; float yaw, bank, jet, slide, speed, time; unsigned chain; };
struct Trial {
    const Course* course = nullptr;
    Boat prev, boat;
    float time = 0, charge = .58f, banked = 0, safeS = 0, outside = 0, offTime = 0;
    float driftTime = -10, rescueTime = -10, rescuePenalty = 0;
    float station = 0, lapDistance = 0, safeDistance = 0;
    bool finished = false, boostLocked = false;
    unsigned chain = 0;
    std::vector<Wake> wake;
    std::vector<Frame> replay;
    void reset(const Course& c);
    unsigned tick(const Input& i, float dt);
    unsigned recover();
private:
    float sampleTime = 0, wakeTime = 0;
    void capture();
};
std::wstring clockText(float t, bool millis = false);
}
