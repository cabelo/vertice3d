#pragma once
#include "game.hpp"
#include "shaders.hpp"
#include <GLES3/gl3.h>
#include <cstdio>
#include <cstddef>
#include <vector>
#include <array>

namespace vertice {
inline constexpr V3 colors[]={
    {},{0,.874f,.96f},{1,.48f,.032f},{.61f,.24f,1},{.09f,.92f,.43f},
    {.13f,.52f,1},{1,.13f,.39f},{1,.76f,.042f}
};
struct Vertex { V3 pos,normal,uvKind; };
struct Instance {V3 center; float type; V3 color; float alpha=1;};
struct Mesh {int start=0,count=0;};
struct View {
    V3 f,rt,up;
    float dist,zoom,left=1000,right=-1000,bottom=1000,top=-1000;
    View(double yaw,double pitch,double roll,float distance,float scale):dist(distance),zoom(scale){
        const float sa=std::sin(yaw),ca=std::cos(yaw),sp=std::sin(pitch),cp=std::cos(pitch);
        const float cr=std::cos(roll),sr=std::sin(roll);
        f={sa*cp,sp,ca*cp};
        const V3 h{ca,0,-sa},v{-sa*sp,cp,-ca*sp};
        rt=h*cr+v*sr;up=v*cr-h*sr;
    }
    void include(V3 low,V3 high){
        for(int i=0;i<8;++i){
            V3 p{i&1?high.x:low.x,i&2?high.y:low.y,i&4?high.z:low.z};
            const float z=dist-f.dot(p),x=rt.dot(p)/z,y=up.dot(p)/z;
            left=std::min(left,x);right=std::max(right,x);
            bottom=std::min(bottom,y);top=std::max(top,y);
        }
    }
};
inline V3 sidePoint(int i,float u,float v,float z){
    return i==0?V3{u,v,z}:i==1?V3{v,-u,z}:i==2?V3{-u,-v,z}:V3{-v,u,z};
}
struct Geometry {
    std::vector<Vertex> vertices;
    Mesh block,well,rim,glow;
    void quad(V3 a,V3 b,V3 c,V3 d,V3 n,float kind,float x=1,float y=1){
        const Vertex q[]={{a,n,{0,0,kind}},{b,n,{x,0,kind}},{c,n,{x,y,kind}},{d,n,{0,y,kind}}};
        for(int i:{0,1,2,0,2,3})vertices.push_back(q[i]);
    }
    int size()const{return int(vertices.size());}
    Geometry(){
        // Face plana, doze chanfros e oito vértices truncados. Uma malha compartilhada.
        const float r=.493f,b=.431f;
        for(int i=0;i<3;++i){
            int j=(i+1)%3,k=(i+2)%3;
            auto p=[=](float u,float v,float w){V3 pt{};pt[i]=u;pt[j]=v;pt[k]=w;return pt;};
            for(float s:{-1.f,1.f}){
                float sx=i==1?1.f:s;
                float sy=i==0?1.f:-s;
                V3 n=p(s,0,0);
                auto face=[&](float u,float v){
                    if(i==0)return p(s*r,v,-sx*u);
                    if(i==1)return p(s*r,sy*v,u);
                    return p(s*r,s*u,v);
                };
                quad(face(-b,-b),face(b,-b),face(b,b),face(-b,b),n,0);
                for(float t:{-1.f,1.f}){
                    quad(p(s*r,t*b,-b),p(s*r,t*b,b),p(s*b,t*r,b),p(s*b,t*r,-b),p(s,t,0),0);
                }
            }
        }
        for(float x:{-1.f,1.f})for(float y:{-1.f,1.f})for(float z:{-1.f,1.f}){
            const V3 n{x,y,z};
            for(int i=0;i<3;++i){
                V3 a=n*b;a[i]=r*n[i];vertices.push_back({a,n,{.5f,.5f,0}});
            }
        }
        block={0,size()};well.start=size();
        quad({-2.5f,-2.5f,-5},{2.5f,-2.5f,-5},{2.5f,2.5f,-5},{-2.5f,2.5f,-5},{0,0,1},2,5,5);
        for(int i=0;i<4;++i){
            auto p=[=](float x,float z){return sidePoint(i,x,2.5f,z);};
            quad(p(-2.5f,-5),p(2.5f,-5),p(2.5f,5),p(-2.5f,5),sidePoint(i,0,-1,0),1,5,10);
        }
        well.count=size()-well.start;rim.start=size();
        for(int i=0;i<4;++i){
            const float a=2.5f,b=2.875f;
            auto s=[=](float x,float y,float z){return sidePoint(i,x,y,z);};
            for(int iFace=0;iFace<2;iFace++){
                float z=iFace?4.76f:5.f;
                for(V3 pt:{V3{-a,a,z},{a,a,z},{b,b,z},{-a,a,z},{b,b,z},{-b,b,z}})
                    vertices.push_back({s(pt.x,pt.y,z),{0,0,iFace?-1.f:1.f},{pt.x,pt.y,iFace?4.f:3.f}});
            }
            for(float v:{a,b})quad(s(-v,v,4.76f),s(v,v,4.76f),s(v,v,5),s(-v,v,5),s(0,v==a?-1:1,0),5,1,.24f);
        }
        rim.count=size()-rim.start;
        glow.start=size();
        for(V3 p:{V3{-1,-1,0},{1,-1,0},{1,1,0},{-1,-1,0},{1,1,0},{-1,1,0}})
            vertices.push_back({p,{0,0,1},{p.x,p.y,6}});
        glow.count=size()-glow.start;
    }
};
struct Renderer {
    GLuint program=0,vao=0,meshBuffer=0,instances=0;
    GLint rot=0,eye=0,projection=0,rightDir=0,upDir=0,forwardDir=0,distance=0,rimOpacity=0,activePos=0,activeColor=0;
    Mesh well,block,rim,glow;
    static GLuint shader(GLenum type,const char* source){
        GLuint sh=glCreateShader(type);glShaderSource(sh,1,&source,nullptr);glCompileShader(sh);
        GLint ok=0;glGetShaderiv(sh,GL_COMPILE_STATUS,&ok);
        if(!ok){
            char log[2048]{};glGetShaderInfoLog(sh,sizeof(log),nullptr,log);
            std::fprintf(stderr,"GLSL: %s\n",log);glDeleteShader(sh);return 0;
        }
        return sh;
    }
    bool init(){
        GLuint v=shader(GL_VERTEX_SHADER,vs),f=shader(GL_FRAGMENT_SHADER,fs);
        if(!v||!f)return false;
        program=glCreateProgram();glAttachShader(program,v);glAttachShader(program,f);
        glLinkProgram(program);glDeleteShader(v);glDeleteShader(f);
        GLint ok=0;glGetProgramiv(program,GL_LINK_STATUS,&ok);
        if(!ok){
            char log[2048]{};glGetProgramInfoLog(program,sizeof(log),nullptr,log);
            std::fprintf(stderr,"Link: %s\n",log);return false;
        }
        glUseProgram(program);
        auto u=[&](const char* name){return glGetUniformLocation(program,name);};
        rot=u("rotation");eye=u("eye");projection=u("projection");
        rightDir=u("rightDir");upDir=u("upDir");forwardDir=u("forwardDir");
        distance=u("distanceToOrigin");rimOpacity=u("rimOpacity");
        activePos=u("activePos");activeColor=u("activeColor");
        Geometry geo;well=geo.well;block=geo.block;rim=geo.rim;glow=geo.glow;
        glGenVertexArrays(1,&vao);glBindVertexArray(vao);
        glGenBuffers(1,&meshBuffer);glBindBuffer(GL_ARRAY_BUFFER,meshBuffer);
        glBufferData(GL_ARRAY_BUFFER,geo.size()*sizeof(Vertex),geo.vertices.data(),GL_STATIC_DRAW);
        for(int i=0;i<3;++i){
            glEnableVertexAttribArray(i);
            glVertexAttribPointer(i,3,GL_FLOAT,GL_FALSE,sizeof(Vertex),reinterpret_cast<void*>(i*sizeof(V3)));
        }
        glGenBuffers(1,&instances);glBindBuffer(GL_ARRAY_BUFFER,instances);
        glBufferData(GL_ARRAY_BUFFER,(Cap+32)*sizeof(Instance),nullptr,GL_DYNAMIC_DRAW);
        for(int i=0;i<2;++i){
            glEnableVertexAttribArray(i+3);
            glVertexAttribPointer(i+3,4,GL_FLOAT,GL_FALSE,sizeof(Instance),reinterpret_cast<void*>(i*4*sizeof(float)));
            glVertexAttribDivisor(i+3,1);
        }
        glClearColor(0,0,0,0);glEnable(GL_DEPTH_TEST);glDepthFunc(GL_LEQUAL);
        glEnable(GL_BLEND);
        glBlendFuncSeparate(GL_SRC_ALPHA,GL_ONE_MINUS_SRC_ALPHA,GL_ONE,GL_ONE_MINUS_SRC_ALPHA);
        return glGetError()==GL_NO_ERROR;
    }
    void batch(Mesh mesh,const Instance* data,int count){
        if(count<=0)return;
        glBufferSubData(GL_ARRAY_BUFFER,0,count*sizeof(Instance),data);
        glDrawArraysInstanced(GL_TRIANGLES,mesh.start,mesh.count,count);
    }
    void begin(const View& v,int w,int h,int axis=-1,float angle=0){
        glViewport(0,0,w,h);glClear(GL_COLOR_BUFFER_BIT|GL_DEPTH_BUFFER_BIT);
        glUseProgram(program);glBindVertexArray(vao);glBindBuffer(GL_ARRAY_BUFFER,instances);
        float focal=v.zoom*std::min(w/(v.right-v.left),h/(v.top-v.bottom));
        glUniform4f(projection,2*focal/w,2*focal/h,-focal*(v.right+v.left)/w,-focal*(v.top+v.bottom)/h);
        vec(rightDir,v.rt);vec(upDir,v.up);vec(forwardDir,v.f);vec(eye,v.f*v.dist);
        glUniform1f(distance,v.dist);
        float matrix[9];
        for(int i=0;i<3;++i){
            V3 u{};u[i]=1;u=u.rotate(axis,angle);
            matrix[3*i]=u.x;matrix[3*i+1]=u.y;matrix[3*i+2]=u.z;
        }
        glUniformMatrix3fv(rot,1,GL_FALSE,matrix);
    }
    void vec(GLint loc,V3 p){glUniform3f(loc,p.x,p.y,p.z);}
    void lights(Instance* lights,int count){
        if(!count)return;
        glDepthMask(GL_FALSE);
        glBlendFuncSeparate(GL_SRC_ALPHA,GL_ONE,GL_ONE,GL_ONE_MINUS_SRC_ALPHA);
        batch(glow,lights,count);
        glBlendFuncSeparate(GL_SRC_ALPHA,GL_ONE_MINUS_SRC_ALPHA,GL_ONE,GL_ONE_MINUS_SRC_ALPHA);
        glDepthMask(GL_TRUE);
    }
    void preview(int id,int w,int h){
        Piece p=Piece::make(id);
        V3 center{};
        for(int a=0;a<3;++a)center[a]=.5f*(p.bound(a,false)+p.bound(a,true));
        View v(-.62,.41,0,9.5f,.81f);
        Instance blocks[4],halos[4];
        for(int i=0;i<p.shape.n;++i){
            V3 c=xyz(p.shape.cells[i])-center,d{.5f,.5f,.5f};
            v.include(c-d,c+d);
            blocks[i]={c,1,colors[p.shape.color]};
            halos[i]={c,1.65f,colors[p.shape.color],.20f};
        }
        begin(v,w,h);batch(block,blocks,p.shape.n);lights(halos,p.shape.n);
    }
    void draw(const Game& g,int w,int h,bool xray,bool ready){
        const auto* a=g.camera.now;
        View v(a[0],a[1],a[2],15.3f,.77f*a[3]);
        v.include({-2.875f,-2.875f,4.76f},{2.875f,2.875f,5.025f});
        v.include({-2.52f,-2.52f,-5.03f},{2.52f,2.52f,-5});
        begin(v,w,h,g.axis,g.angle());
        const Match& m=g.m;
        const V3 camera=v.f*v.dist,cyan{.18f,.88f,1.f};
        const V3 color=colors[m.piece.shape.color];
        vec(activeColor,color);vec(activePos,g.center(0));
        float opacity=std::clamp(1.f-(std::max(std::abs(camera.x),std::abs(camera.y))-2.5f)*.19f,.43f,1.f);
        glUniform1f(rimOpacity,camera.z>5?opacity:1.f);
        const Instance dummy{{},0,{}};
        batch(well,&dummy,1);
        Instance blocks[Cap+4],ghosts[8],halos[Cap+32];
        int nb=0,ng=0,nl=0;
        for(int i=0;i<Cap;++i)if(m.field[i])
            blocks[nb++]={world({i%W,i/W%W,i/Area}),0,colors[m.field[i]]};
        if(!m.ended){
            int d=m.distance();
            for(int i=0;i<m.piece.shape.n;++i){
                V3 c=g.center(i);
                if(xray)ghosts[ng++]={c,2,color};
                else blocks[nb++]={c,1,color};
                halos[nl++]={c,1.7f,color,xray?.16f:.33f};
                if(!ready && d>0 && !g.bonus){
                    V3 p=world(m.piece.cell(i)+Cell{0,0,-d});
                    ghosts[ng++]={p,3,color};
                    halos[nl++]={p,1.1f,color,.15f};
                }
            }
        }
        batch(block,blocks,nb);
        if(ng)batch(block,ghosts,ng);
        batch(rim,&dummy,1);
        for(int i=0;i<4;i++){
            for(float x:{-.66f,-.32f,0.f,.32f,.66f})
                halos[nl++]={sidePoint(i,x,2.69f,5.03f),.40f,cyan,.21f*opacity};
            for(float x:{-2.55f,2.55f})
                halos[nl++]={sidePoint(i,x,2.69f,5.04f),.36f,cyan,.24f*opacity};
        }
        if(g.impactAge<650){
            const float t=float(g.impactAge)/650.f,f=1-t;
            for(int i=0;i<m.placed.shape.n;++i)
                halos[nl++]={world(m.placed.cell(i))+v.f*.65f,1.4f+t*1.5f,cyan,.54f*f*f*f};
            for(int z=0;z<m.lines;z++)for(int j=0;j<22;++j){
                float r=1.f+.22f*(j%7)+t*.87f,b=j*2.4f;
                halos[nl++]={{r*std::sin(b),r*std::cos(b),m.removed[z]-4.5f+t*(j%6)*.53f},
                              .19f+.32f*t,cyan,.93f*f};
            }
        }
        lights(halos,nl);
    }
};
} // namespace vertice
