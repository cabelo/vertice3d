#include "renderer.hpp"
#include <emscripten.h>
#include <emscripten/html5.h>

using namespace vertice;
namespace {
Game game;
struct Surface {
    EMSCRIPTEN_WEBGL_CONTEXT_HANDLE context=0;
    Renderer renderer;
    bool open(const char* selector){
        EmscriptenWebGLContextAttributes a{};
        emscripten_webgl_init_context_attributes(&a);
        a.majorVersion=2;a.minorVersion=0;
        a.alpha=true;a.depth=true;a.antialias=true;a.premultipliedAlpha=true;
        a.enableExtensionsByDefault=false;
        context=emscripten_webgl_create_context(selector,&a);
        return context>0 && current() && renderer.init();
    }
    bool current(){
        return emscripten_webgl_make_context_current(context)==EMSCRIPTEN_RESULT_SUCCESS;
    }
} board,mini;
}
extern "C" {
EMSCRIPTEN_KEEPALIVE int gfx_init(int small){
    Surface& s=small?mini:board;
    return s.open(small?"#preview":"#pit");
}
EMSCRIPTEN_KEEPALIVE void reset_game(uint32_t seed,int reduced){
    game=Game(seed,reduced!=0);
}
EMSCRIPTEN_KEEPALIVE int command(int code){return game.action(code);}
EMSCRIPTEN_KEEPALIVE int tick(double dt,int playing,int fast,int dragging,double roll){
    if(roll)game.camera.aim(0,0,roll);
    const int camera=game.camera.advance(dt,dragging,game.reduce)?Dirty:0;
    return camera|(playing?game.update(dt,fast):0);
}
EMSCRIPTEN_KEEPALIVE void look(double yaw,double pitch,double tilt,double zoom){
    game.camera.aim(yaw,pitch,tilt,zoom);
}
EMSCRIPTEN_KEEPALIVE void orbit_step(int dx,int dy){game.camera.step(dx,dy);}
EMSCRIPTEN_KEEPALIVE void home_view(int top){game.camera.home(top);}
EMSCRIPTEN_KEEPALIVE int changed_view(){return game.camera.moved();}
EMSCRIPTEN_KEEPALIVE double view_angle(int axis){return axis>=0&&axis<4?game.camera.goal[axis]:0;}
EMSCRIPTEN_KEEPALIVE int stat_value(int index){
    const Match& m=game.m;
    switch(index){
        case 0:return m.score;case 1:return m.cleared;case 2:return m.count;
        case 3:return m.height();case 4:return m.level();case 5:return m.next;
        case 6:return m.lines;case 7:return m.gain;case 8:return m.ended;
        case 9:return m.piece.id;case 10:return m.distance();
        case 11:return m.piece.at.x;case 12:return m.piece.at.y;case 13:return m.piece.at.z;
        default:return -1;
    }
}
EMSCRIPTEN_KEEPALIVE void draw_board(int width,int height,int seeThrough,int ready){
    if(board.current())board.renderer.draw(game,width,height,seeThrough,ready);
}
EMSCRIPTEN_KEEPALIVE void draw_preview(int width,int height){
    if(mini.current())mini.renderer.preview(game.m.next,width,height);
}
}

// Apenas se WebGL 2 não estiver disponível. O adaptador lê em lote o estado
// e a interpolação do mesmo jogo C++, sem outra simulação em JavaScript.
extern "C" EMSCRIPTEN_KEEPALIVE const float* scene_snapshot(){
    static float out[384];
    float* data=out;
    auto vec=[&](V3 v){*data++=v.x;*data++=v.y;*data++=v.z;};
    const Match& m=game.m;
    for(double x:game.camera.now)*data++=float(x);
    *data++=game.axis;*data++=game.angle();
    *data++=m.ended;*data++=m.piece.shape.color;*data++=m.piece.shape.n;
    *data++=m.distance();
    for(int i=0;i<m.piece.shape.n;i++){
        vec(game.center(i)+V3{2,2,4.5f});vec(xyz(m.piece.cell(i)));
    }
    const Shape& next=shapes[m.next];
    *data++=next.color;*data++=next.n;
    for(int i=0;i<next.n;i++)vec(xyz(next.cells[i]));
    for(auto color:m.field)*data++=color;
    *data++=float(game.impactAge);*data++=m.placed.shape.n;
    for(int i=0;i<m.placed.shape.n;i++)vec(xyz(m.placed.cell(i)));
    *data++=m.lines;
    for(int i=0;i<m.lines;i++)*data++=m.removed[i];
    return out;
}
