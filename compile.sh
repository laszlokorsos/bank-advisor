set -eu
g++ -std=c++17 -O3 -ffast-math -march=native sim.cpp -o edge
g++ -std=c++17 -O3 -ffast-math -march=native compare.cpp -o compare
