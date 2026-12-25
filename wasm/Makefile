EMXX ?= em++
CXX ?= c++
PYTHON ?= python3
FLAGS := -std=c++17 -O3 -flto -fno-exceptions -fno-rtti -Wall -Wextra
WASM := --no-entry -sMIN_WEBGL_VERSION=2 -sMAX_WEBGL_VERSION=2 -sFILESYSTEM=0 \
        -sMODULARIZE=1 -sEXPORT_NAME=VerticeEngine -sENVIRONMENT=web,node \
        -sINITIAL_MEMORY=16777216 -sEXPORTED_RUNTIME_METHODS=HEAPF32 -sSTACK_SIZE=524288 -sASSERTIONS=0

.PHONY: all test clean
all: build/Vertice-3D.html
build:
	mkdir -p build
build/engine.js: main.cpp game.hpp renderer.hpp shaders.hpp Makefile | build
	$(EMXX) $(FLAGS) $(WASM) main.cpp -o $@
build/engine.wasm: build/engine.js
	@test -s $@ || $(EMXX) $(FLAGS) $(WASM) main.cpp -o build/engine.js
build/Vertice-3D.html: build/engine.js build/engine.wasm bundle.py $(wildcard web/* assets/*)
	$(PYTHON) bundle.py
build/check: tests/test.cpp game.hpp | build
	$(CXX) -std=c++17 -O2 -Wall -Wextra -pedantic tests/test.cpp -o $@
test: all build/check
	./build/check
	node tests/wasm.cjs
	node tests/touch.cjs
clean:
	rm -rf build
