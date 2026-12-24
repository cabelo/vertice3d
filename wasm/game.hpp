#pragma once
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>

namespace vertice {
constexpr int W=5, H=10, Area=W*W, Cap=Area*H;
constexpr double Pi=3.14159265358979323846;
struct Cell {
    int x=0,y=0,z=0;
    Cell operator+(Cell b)const {return {x+b.x,y+b.y,z+b.z};}
    int& operator[](int a) {return a==0?x:a==1?y:z;}
    int operator[](int a)const {return a==0?x:a==1?y:z;}
    Cell turn(int a,int s)const {
        return a==0?Cell{x,-s*z,s*y}:a==1?Cell{s*z,y,-s*x}:Cell{-s*y,s*x,z};
    }
    int index()const {return z*Area+y*W+x;}
    bool inside()const {return x>=0&&x<W&&y>=0&&y<W&&z>=0&&z<H;}
};
struct Shape {int color, n; Cell cells[4];};
inline constexpr Shape shapes[]={
 {1,4,{{-1,0,0},{0,0,0},{1,0,0},{0,-1,0}}},
 {2,4,{{0,1,0},{0,0,0},{0,-1,0},{1,-1,0}}},
 {3,4,{{-1,1,0},{0,1,0},{0,0,0},{1,0,0}}},
 {4,3,{{-1,0,0},{0,0,0},{1,0,0}}},
 {5,4,{{0,0,0},{1,0,0},{0,-1,0},{1,-1,0}}},
 {6,3,{{0,0,0},{1,0,0},{0,1,0}}},
 {1,4,{{-1,0,0},{0,0,0},{0,0,1},{1,0,1}}},
 {7,4,{{0,0,0},{1,0,0},{0,1,0},{0,0,1}}},
 {2,2,{{0,0,0},{1,0,0}}},
 {3,1,{{0,0,0}}},
 {5,4,{{-1,0,0},{0,0,0},{1,0,0},{1,1,0}}},
 {4,4,{{0,0,0},{0,1,0},{1,1,0},{1,1,1}}},
 {6,4,{{-1,0,0},{0,0,0},{1,0,0},{2,0,0}}}
};
constexpr int N=sizeof(shapes)/sizeof(Shape);
struct Piece {
    Shape shape;
    Cell at;
    int id;
    Cell cell(int i)const {return at+shape.cells[i];}
    int bound(int a,bool high)const {
        int v=shape.cells[0][a];
        for(int i=1;i<shape.n;++i)
            v=high?std::max(v,shape.cells[i][a]):std::min(v,shape.cells[i][a]);
        return v;
    }
    static Piece make(int id) {
        Piece p{shapes[id],{},id};
        for(int a=0;a<2;a++)p.at[a]=(W-1-p.bound(a,true)-p.bound(a,false))/2;
        p.at.z=H-1-p.bound(2,true);
        return p;
    }
};
struct Match {
    uint8_t field[Cap]{};
    uint32_t rng=1;
    int bag[N]{},left=0,next=1;
    int score=0,cleared=0,count=0,resets=0;
    double fall=0,contact=0;
    bool ended=false;
    Piece piece=Piece::make(0),placed{};
    int removed[H]{},lines=0,gain=0;
    explicit Match(uint32_t seed=1):rng(seed?seed:1) {
        piece.at.y=4;piece.at.z=8;
    }
    int level()const {return 1+cleared/5;}
    double speed()const {return std::max(165.,1440*std::pow(.855,level()-1));}
    int height()const {
        for(int i=Cap-1;i>=0;i--)if(field[i])return i/Area+1;
        return 0;
    }
    uint32_t random(){
        rng^=rng<<13;rng^=rng>>17;rng^=rng<<5;return rng;
    }
    int draw(){
        if(!left){
            for(int i=0;i<N;++i)bag[i]=i;
            for(int i=N-1;i>0;--i)std::swap(bag[i],bag[random()%(i+1)]);
            left=N;
        }
        return bag[--left];
    }
    bool valid(const Piece& p,Cell delta={})const {
        for(int i=0;i<p.shape.n;++i){
            Cell v=p.cell(i)+delta;
            if(!v.inside()||field[v.index()])return false;
        }
        return true;
    }
    int distance()const {
        int d=0;
        while(d<H&&valid(piece,{0,0,-d-1}))++d;
        return d;
    }
    void relax(){if(contact>0&&resets++<9)contact=0;}
    bool move(int x,int y){
        Cell delta{x,y,0};
        if(ended||!valid(piece,delta))return false;
        piece.at=piece.at+delta;relax();return true;
    }
    bool rotate(int axis,int s){
        if(ended)return false;
        Piece p=piece;
        for(int i=0;i<p.shape.n;++i)p.shape.cells[i]=p.shape.cells[i].turn(axis,s);
        for(int a=0;a<3;a++)
            p.at[a]=std::clamp(p.at[a],-p.bound(a,false),(a==2?H:W)-1-p.bound(a,true));
        // Pequenos deslocamentos para girar junto às paredes ou perto da pilha.
        constexpr Cell kicks[]={{},{1,0,0},{-1,0,0},{0,1,0},{0,-1,0},{0,0,1}};
        for(auto offset:kicks)if(valid(p,offset)){
            piece=p;piece.at=p.at+offset;relax();return true;
        }
        return false;
    }
    bool integrate(double dt,bool fast){
        if(ended)return false;
        if(!valid(piece,{0,0,-1})){
            contact+=dt;return contact>=(fast?135:610);
        }
        contact=0;fall+=dt/(fast?70:speed());
        if(fall>=1){piece.at.z--;fall-=1;}
        return false;
    }
    void compact(){
        lines=0;int write=0;
        for(int z=0;z<H;++z){
            const auto* src=field+z*Area;
            if(!std::memchr(src,0,Area)){removed[lines++]=z;continue;}
            if(write<z)std::memcpy(field+write*Area,src,Area);
            ++write;
        }
        std::memset(field+write*Area,0,Cap-write*Area);
    }
    bool place(int bonus=0){
        if(ended)return false;
        placed=piece;
        for(int i=0;i<piece.shape.n;++i)field[piece.cell(i).index()]=piece.shape.color;
        compact();
        gain=(piece.shape.n*5+bonus*2+250*lines*lines)*level();
        score+=gain;cleared+=lines;count++;
        fall=contact=0;resets=0;
        piece=Piece::make(next);next=draw();ended=!valid(piece);
        return true;
    }
};
struct V3 {
    float x=0,y=0,z=0;
    V3 operator+(V3 b)const{return {x+b.x,y+b.y,z+b.z};}
    V3 operator-(V3 b)const{return {x-b.x,y-b.y,z-b.z};}
    V3 operator*(float s)const{return {x*s,y*s,z*s};}
    float dot(V3 b)const{return x*b.x+y*b.y+z*b.z;}
    float& operator[](int a){return a==0?x:a==1?y:z;}
    float operator[](int a)const{return a==0?x:a==1?y:z;}
    V3 rotate(int a,float radians)const{
        if(a<0)return *this;
        int b=(a+1)%3,c=(a+2)%3;
        V3 p=*this;auto u=p[b],v=p[c];
        float cs=std::cos(radians),sn=std::sin(radians);
        p[b]=u*cs-v*sn;p[c]=v*cs+u*sn;return p;
    }
};
inline V3 xyz(Cell c){return {float(c.x),float(c.y),float(c.z)};}
inline V3 world(Cell c){return xyz(c)-V3{2,2,4.5f};}
struct Camera {
    enum {Yaw,Pitch,Roll,Zoom};
    static constexpr double initial[]={.107,-.116,0,1};
    double now[4]={initial[0],initial[1],0,1},goal[4]={initial[0],initial[1],0,1};
    void home(bool top){
        for(int a=0;a<3;++a){
            const auto base=top?0:initial[a];
            goal[a]=base+2*Pi*std::round((now[a]-base)/(2*Pi));
        }
        goal[Zoom]=1;
    }
    void aim(double yaw,double pitch,double roll,double zoom=1){
        goal[Yaw]+=yaw;goal[Pitch]+=pitch;goal[Roll]+=roll;
        goal[Zoom]=std::clamp(goal[Zoom]*zoom,.58,1.55);
    }
    void step(int x,int y){aim(x*Pi/4,y*Pi/4,0);}
    bool moved()const{
        for(int a=0;a<3;++a)
            if(std::abs(std::sin((goal[a]-initial[a])*.5))>.0001)return true;
        return std::abs(goal[3]-1)>.0001;
    }
    bool advance(double dt,bool dragging,bool instant){
        bool dirty=false;
        for(int i=0;i<4;++i){
            double d=goal[i]-now[i];if(!d)continue;
            if(instant||std::abs(d)<.00013)now[i]=goal[i];
            else now[i]+=d*(1-std::exp(-dt/(dragging?29.:64.)));
            dirty=true;
        }
        return dirty;
    }
};
enum Result {Dirty=1,Placed=2,Rotated=4,GameOver=8};
struct Game {
    Match m;
    Camera camera;
    bool reduce=false;
    double elapsed=0,duration=0,impactAge=1000;
    int bonus=0,axis=-1,sign=0;
    Piece prev{};
    V3 from[4]{};
    explicit Game(uint32_t seed=1,bool reduced=false):m(seed),reduce(reduced){}
    float progress()const {
        if(!duration)return 1;
        float t=float(elapsed/duration);
        return bonus?t*t:1-(1-t)*(1-t)*(1-t);
    }
    float angle()const{return axis<0?0:float(Pi*.5)*sign*progress();}
    V3 center(int i)const{
        if(!duration)return world(m.piece.cell(i));
        float q=progress();
        if(axis>=0){
            V3 pivot=world(prev.at)*(1-q)+world(m.piece.at)*q;
            return pivot+xyz(prev.shape.cells[i]).rotate(axis,angle());
        }
        return from[i]*(1-q)+world(m.piece.cell(i))*q;
    }
    int place(){
        m.place(bonus);bonus=0;duration=0;axis=-1;impactAge=reduce?1000:0;
        return Dirty|Placed|(m.ended?GameOver:0);
    }
    int action(int code){
        if(m.ended||bonus)return 0;
        V3 start[4];for(int i=0;i<m.piece.shape.n;++i)start[i]=center(i);
        const Piece old=m.piece;
        const Cell moves[]={{-1,0,0},{0,-1,0},{1,0,0},{0,1,0}};
        int a=-1,s=0;
        if(code>=0&&code<4){
            if(!m.move(moves[code].x,moves[code].y))return 0;
        }else if(code>=4&&code<10){
            a=(code-4)%3;s=code<7?-1:1;
            if(!m.rotate(a,s))return 0;
        }else if(code==10){
            bonus=m.distance();m.piece.at.z-=bonus;
            if(!bonus||reduce)return place();
        }else return 0;
        prev=old;axis=a;sign=s;elapsed=0;
        for(int i=0;i<m.piece.shape.n;++i)from[i]=start[i];
        duration=reduce?0:(bonus?72+bonus*13:axis>=0?155:78);
        if(reduce)axis=-1;
        return Dirty|(a>=0?Rotated:0);
    }
    int update(double dt,bool fast){
        if(m.ended)return 0;
        int flags=0;
        if(impactAge<650){impactAge+=dt;flags|=Dirty;}
        if(duration){
            elapsed+=dt;flags|=Dirty;
            if(elapsed>=duration){
                duration=0;axis=-1;
                if(bonus)return place();
            }
        }
        if(bonus)return flags;
        int z=m.piece.at.z;
        if(m.integrate(dt,fast))return place();
        if(z!=m.piece.at.z){
            for(int i=0;i<m.piece.shape.n;++i)from[i]=world(m.piece.cell(i))+V3{0,0,1};
            axis=-1;elapsed=0;
            duration=reduce?0:std::min({116.,m.speed()*.5,fast?64.:116.});
            flags|=Dirty;
        }
        return flags;
    }
};
} // namespace vertice
