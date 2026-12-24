#include "../game.hpp"
#include <cassert>
#include <random>
#include <cstdio>
using namespace vertice;
static int occupied(const Match& m){
    int t=0;for(int v:m.field)t+=v!=0;return t;
}
int main(){
    Match m;
    assert(m.height()==0&&!occupied(m)&&m.score==0);
    assert(m.move(0,-1)&&m.move(0,-1)&&m.distance()==8);
    m.piece.at.z-=8;m.place(8);
    assert(m.score==36&&occupied(m)==4&&m.height()==1&&m.count==1);
    Match layers;
    for(int z:{1,3,4,6})std::memset(layers.field+Area*z,1,Area);
    layers.field[5*Area+4]=3;layers.field[9*Area+24]=2;
    layers.compact();
    assert(layers.lines==4&&layers.field[54]==3&&layers.field[149]==2);
    assert(layers.height()==6&&occupied(layers)==2);
    Match full;
    std::memset(full.field,1,Area);full.field[12]=0;
    full.cleared=4;full.piece=Piece::make(9);full.piece.at={2,2,0};
    assert(full.place()&&full.score==255&&full.cleared==5&&full.level()==2&&!occupied(full));
    for(int axis=0;axis<3;++axis)for(int id=0;id<N;++id){
        Match t;t.piece=Piece::make(id);t.piece.at={2,2,4};
        auto orig=t.piece;
        for(int r=0;r<4;++r)assert(t.rotate(axis,1));
        for(int j=0;j<orig.shape.n;++j)assert(t.piece.cell(j).index()==orig.cell(j).index());
        assert(t.rotate(axis,-1)&&t.rotate(axis,1));
        for(int j=0;j<orig.shape.n;++j)assert(t.piece.cell(j).index()==orig.cell(j).index());
    }
    Game a;
    a.action(10);assert(a.bonus==8&&a.action(0)==0&&a.m.score==0);
    assert(a.update(178,false)&Placed);assert(a.m.score==36);
    std::mt19937 rand(4242);
    int placed=0;
    for(int run=0;run<1000;++run){
        Match t(rand());assert(t.height()==0);
        while(!t.ended){
            for(int k=0;k<14;++k){
                int r=rand()%8;
                if(r<3)t.rotate(r,(rand()%2)?1:-1);
                else if(r<7)t.move((r==3)-(r==4),(r==5)-(r==6));
                else t.integrate(80,true);
                assert(t.valid(t.piece));
                for(int i=0;i<t.piece.shape.n;i++)for(int j=i+1;j<t.piece.shape.n;j++)
                    assert(t.piece.cell(i).index()!=t.piece.cell(j).index());
            }
            int before=occupied(t),d=t.distance(),n=t.piece.shape.n;
            t.piece.at.z-=d;
            assert(t.valid(t.piece)&&!t.valid(t.piece,{0,0,-1}));
            assert(t.place(d)&&occupied(t)==before+n-Area*t.lines);
            assert(++placed<400000&&t.count<400);
        }
        assert(!t.valid(t.piece)&&!t.place());
    }
    std::printf("C++ OK, 1.000 partidas, %d peças, 13 formatos e 3 eixos.\n",placed);
}
