// Verifica os mesmos shaders GLSL e a geometria com GLES 3 e EGL, sem janela.
#include <EGL/egl.h>
#include "../renderer.hpp"
#include <cassert>
#include <fstream>
using namespace vertice;

int main(int argc,char** argv){
    EGLDisplay display=eglGetDisplay(EGL_DEFAULT_DISPLAY);
    assert(eglInitialize(display,nullptr,nullptr));
    EGLint attrs[]={EGL_SURFACE_TYPE,EGL_PBUFFER_BIT,EGL_RENDERABLE_TYPE,EGL_OPENGL_ES3_BIT,
        EGL_RED_SIZE,8,EGL_GREEN_SIZE,8,EGL_BLUE_SIZE,8,EGL_ALPHA_SIZE,8,EGL_DEPTH_SIZE,24,EGL_NONE};
    EGLConfig config;EGLint count;
    assert(eglChooseConfig(display,attrs,&config,1,&count)&&count>0);
    EGLint ctx[]={EGL_CONTEXT_CLIENT_VERSION,3,EGL_NONE};
    auto context=eglCreateContext(display,config,EGL_NO_CONTEXT,ctx);
    constexpr int size=896;
    EGLint pb[]={EGL_WIDTH,size,EGL_HEIGHT,size,EGL_NONE};
    auto surface=eglCreatePbufferSurface(display,config,pb);
    assert(eglMakeCurrent(display,surface,surface,context));
    std::printf("GLES %s, %s\n",glGetString(GL_VERSION),glGetString(GL_RENDERER));
    Renderer r;assert(r.init());
    Game g;
    for(int i=0;i<10;i++){
        if(i==1){g.camera.step(1,1);g.camera.advance(30,0,true);}
        if(i==2){g.action(1);g.action(10);g.update(250,false);}
        if(i>=3){g.camera.step(-1,1);g.camera.advance(30,0,true);}
        if(i==7)g.action(4);
        if(i==8)for(int j=0;j<225;++j)g.m.field[j]=1+j%7;
        if(i==9)r.preview(1,size,size);
        else r.draw(g,size,size,i==4,i==0);
        std::vector<unsigned char> pix(size*size*4);
        glReadPixels(0,0,size,size,GL_RGBA,GL_UNSIGNED_BYTE,pix.data());
        assert(glGetError()==GL_NO_ERROR);
        int visible=0;
        for(size_t j=3;j<pix.size();j+=4)if(pix[j]>32)visible++;
        assert(visible>size*size/30);
        if(argc>1){
            std::ofstream ppm(std::string(argv[1])+std::to_string(i)+".ppm",std::ios::binary);
            ppm<<"P6\n"<<size<<" "<<size<<"\n255\n";
            for(int y=size-1;y>=0;--y)for(int x=0;x<size;++x)
                ppm.write(reinterpret_cast<char*>(pix.data()+4*(y*size+x)),3);
        }
    }
    puts("OK, dez cenas com profundidade, efeitos, câmera e prévia.");
    eglTerminate(display);
}
