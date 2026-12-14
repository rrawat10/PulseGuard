#include "../PulseGuard/timing.h"
#include <cassert>
#include <cstdio>
int main() {
 Timing t;
 assert(t.accept(2000)); assert(!t.accept(2100));
 assert(t.accept(4000)); assert(t.missed==0);
 assert(t.accept(12000)); assert(t.missed==3);
 assert(!t.accept(12001));
 for(uint64_t now=14000;now<86400000000ULL;now+=2000) assert(t.accept(now));
 assert(t.missed==3);
 puts("PASS timing: 24 simulated hours, missed slots, no catch-up reads");
}
