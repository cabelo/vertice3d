#pragma once
// GLSL ES 3.00. As coordenadas em unidades de célula são interpoladas em perspectiva.
namespace vertice {
constexpr const char* vs=R"glsl(#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 uvKind;
layout(location=3) in vec4 offsetType;
layout(location=4) in vec4 pigment;
uniform vec3 rightDir,upDir,forwardDir;
uniform vec4 projection;
uniform float distanceToOrigin;
uniform mat3 rotation;
out vec3 worldPos;
out vec3 worldNormal;
out vec3 local;
out vec2 uv;
flat out float kind;
flat out vec4 tint;
flat out float blockType;
void main(){
    kind=uvKind.z;
    uv=uvKind.xy;
    local=pos;
    tint=pigment;
    blockType=offsetType.w;
    bool piece=kind<0.5 && blockType>.5 && blockType<2.5;
    worldNormal=piece ? rotation*normal:normal;
    worldPos=pos;
    if(kind<.5)worldPos=offsetType.xyz+(piece?rotation*pos:pos);
    else if(kind>5.5)worldPos=offsetType.xyz+(rightDir*pos.x+upDir*pos.y)*offsetType.w;
    float depth=distanceToOrigin-dot(worldPos,forwardDir);
    vec2 plane=vec2(dot(worldPos,rightDir),dot(worldPos,upDir));
    gl_Position=vec4(plane*projection.xy+projection.zw*depth,depth*1.064516-2.064516,depth);
}
)glsl";
constexpr const char* fs=R"glsl(#version 300 es
precision highp float;
in vec3 worldPos;
in vec3 worldNormal;
in vec3 local;
in vec2 uv;
flat in float kind;
flat in vec4 tint;
flat in float blockType;
uniform vec3 eye;
uniform float rimOpacity;
uniform vec3 activePos;
uniform vec3 activeColor;
out vec4 fragColor;

float band(float x,float halfWidth,float aa){
    return 1.0-smoothstep(halfWidth-aa,halfWidth+aa,abs(x));
}
float box(vec2 p, vec2 halfSize, float aa){
    vec2 b=abs(p)-halfSize;
    return 1.0-smoothstep(-aa,aa,max(b.x,b.y));
}
vec3 metal(vec2 p){
    float x=abs(p.x), y=p.y-2.69, w=max(fwidth(y),.001);
    float brush=.018*sin(156.0*y+sin(p.x*3.0))+.013*sin(y*211.0);
    float brushed=.3+.18*cos(3.6*x-3.0*y)+brush+.16*sin(40.0*y)+.075*cos(97.0*y);
    vec3 c=vec3(.46,.64,.86)*brushed+vec3(.012,.039,.079);
    c+=vec3(.14,.23,.32)*band(abs(y)-.172,.006,w);
    c*=1.0-.72*band(abs(y)-.131,.009,w);
    c+=vec3(.16,.43,.60)*band(y+.18,.003,w);
    float seam=abs(x-.66*y-1.07);
    c*=1.0-.8*band(seam,.008,w);
    float slant=x-.74*y;
    float vent=box(vec2(slant-1.85,y),vec2(.506,.097),w);
    float stripes=abs(fract((slant-1.39)*8.85)-.5);
    vec3 vents=mix(vec3(.014,.034,.069),vec3(.23,.35,.47),smoothstep(.20,.42,stripes));
    c=mix(c,vents,vent);
    c*=1.0-.77*box(vec2(x+.50*abs(y),y),vec2(.985,.102),w);
    float led=box(vec2(x,y),vec2(.85,.039),w);
    float core=box(vec2(x,y),vec2(.82,.017),w);
    float glow=exp(-abs(y)*12.0-16.0*max(0.0,x-.82));
    c+=vec3(.035,.48,.65)*glow+vec3(.0,.79,.93)*led+vec3(.87,.9,.97)*core;
    vec2 bolt=vec2(abs(x-1.815)-.603,y);
    float r=length(bolt);
    c=mix(c,vec3(.04,.09,.15),band(r,.055,w));
    c+=vec3(.39,.52,.62)*band(r-.043,.005,w);
    c+=vec3(.17,.24,.34)*band(r,.03,w)*(1.0-band(bolt.x-bolt.y,.009,w));
    float corner=box(vec2(slant-2.55,y),vec2(.155,.107),w);
    c*=1.0-.76*corner;
    c+=vec3(.18,.93,1.13)*box(vec2(slant-2.55,y),vec2(.085,.073),w);
    c+=vec3(.69,.78,.83)*box(vec2(slant-2.55,y),vec2(.021,.061),w);
    c+=vec3(.08,.79,.99)*box(vec2(slant-2.165,y),vec2(.027,.061),w);
    c*=1.0-.7*band(p.y-x,.012,w);
    return c;
}
vec3 grid(){
    vec2 width=max(fwidth(uv),vec2(.0001));
    vec2 g=abs(fract(uv+.5)-.5),pix=g/width;
    float d=min(pix.x,pix.y);
    float light=clamp((worldPos.z+5.0)*.10,0.0,1.0);
    float side=dot(worldNormal,vec3(.28,-.48,.2));
    vec2 t=fract(uv);
    vec3 c=mix(vec3(.021,.052,.114),vec3(.043,.114,.204),light);
    c+=vec3(.034,.068,.096)*max(0.0,.72*t.y-.6*t.x+.06+side*.28);
    c+=vec3(.027,.060,.086)*band(min(g.x,g.y)-.054,.003,min(width.x,width.y));
    c*=1.0-.63*band(d,2.0,.82);
    float along=kind>1.5?5.0:10.0;
    float outer=min(min(uv.x,5.0-uv.x),min(uv.y,along-uv.y));
    float edge=1.0-smoothstep(0.0,.055,outer);
    vec3 lines=mix(vec3(.176,.428,.675),vec3(.327,.707,.949),light+.08*side);
    c=mix(c,lines,band(d,.58+edge*.38,.56));
    c+=vec3(.28,.46,.61)*band(max(pix.x,pix.y),1.2,.65);
    c+=vec3(.04,.19,.25)*exp(-d*.58)*edge;
    vec3 delta=worldPos-activePos;
    c+=activeColor*.16*exp(-.33*dot(delta,delta));
    return c;
}
vec4 crystal(vec3 V){
    vec3 n=normalize(worldNormal);
    vec3 a=abs(local);
    float mx=max(max(a.x,a.y),a.z);
    float mid=max(min(a.x,a.y),min(a.z,max(a.x,a.y)));
    float edge=.493-mid;
    float aa=max(.0007,fwidth(edge));
    vec3 base=tint.rgb;
    vec3 hot=mix(base,vec3(1.0),.55);
    if(blockType>1.5){
        float line=band(edge,.088,aa);
        float core=band(edge,.052,aa);
        vec3 c=mix(base*.65,hot,line)+vec3(.36)*core;
        return vec4(c,mix(.135,.92,line));
    }
    vec3 key=normalize(vec3(-.55,.84,.68));
    vec3 h=normalize(key+V);
    vec3 reflected=reflect(-V,n);
    float facing=max(0.0,dot(n,V));
    float fresnel=pow(max(0.0,1.0-facing),3.0);
    float diffuse=.62+.27*max(0.0,dot(n,key))+.15*n.y+.12*n.z;
    float ramp=clamp(.42+.72*uv.y-.5*uv.x,0.0,1.0);
    vec3 deep=base*vec3(.48,.53,.77)+vec3(.006,.02,.055);
    vec3 body=mix(deep,base*1.09,.27+.73*ramp);
    body+=hot*(.26*pow(ramp,5.0)+.095*pow(1.0-ramp,3.0));
    body*=diffuse*(blockType>.5?1.085:.89);
    float diag=uv.y-.48*uv.x;
    body+=vec3(.06,.068,.075)*smoothstep(.27,.30,diag);
    float spec=pow(max(dot(n,h),0.0),64.0);
    float panel=band(reflected.y+.30*reflected.x-.52,.19,.1);
    body+=vec3(.66,.85,1.0)*(.15*panel+.42*spec+.17*fresnel);
    body*=1.0-.39*exp(-max(edge-.06,0.0)*23.0);
    body+=hot*.33*band(edge-.084,.005,aa);
    body+=hot*.15*exp(-abs(edge-.115)*11.0);
    if(mx<.4928 || mid>.4311){
        float ridge=1.0-abs(mx-.462)/.031;
        vec3 rim=mix(deep,hot,.26+.49*max(0.,dot(n,key))+.13*n.z);
        body=rim+hot*(.22+.51*ridge)+vec3(.29)*fresnel;
    }
    body+=vec3(.63,.76,.85)*band(edge-.062,.0048,aa);
    return vec4(body,1.);
}
void main(){
    if(kind>5.5){
        float d=dot(uv,uv);
        float intensity=exp(-5.6*d)*(1.0-smoothstep(.5,1.0,d));
        fragColor=vec4(tint.rgb,tint.a*intensity);
        return;
    }
    vec3 view=eye-worldPos;
    if(dot(worldNormal,view)<=0.)discard;
    if(kind<.5)fragColor=crystal(normalize(view));
    else if(kind<2.5)fragColor=vec4(grid(),1.);
    else if(kind<3.5)fragColor=vec4(metal(uv),rimOpacity);
    else if(kind<4.5){
        float led=band(uv.y-2.57,.016,fwidth(uv.y));
        fragColor=vec4(vec3(.09,.17,.28)+vec3(.20,.66,.83)*led,rimOpacity);
    }else{
        float stripe=band(uv.y-.05,.012,fwidth(uv.y));
        fragColor=vec4(vec3(.055,.12,.2)+vec3(.16,.34,.54)*stripe,rimOpacity);
    }
}
)glsl";
} // namespace vertice
