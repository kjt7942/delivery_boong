// 접촉 그림자·빛줄기, 아주 옅은 심도와 속도 블러, 블룸, 톤 매핑과 샤프닝 순서로 처리한다
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// 깊이 버퍼만으로 접촉 그림자(r)와 빛줄기(g)를 반해상도로 구한 뒤 색에 합성한다
const DEPTH = `uniform sampler2D tD; uniform float near,far; varying vec2 vUv;
  float dist(vec2 u){ float z=texture2D(tD,u).x*2.-1.; return 2.*near*far/(far+near-z*(far-near)); }`;
const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
// 장면을 MSAA 대상에 직접 그린다. 뒤의 전체 화면 패스 버퍼에는 MSAA와 깊이가 필요 없다
class LightPass extends Pass {
  constructor(scene, camera, sunDir, sunColor, touch, ray, soft) {
    super(); this.scene = scene; this.camera = camera; this.sunDir = sunDir; this.v = new THREE.Vector3();
    this.target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: touch ? 2 : 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.depth = this.target.depthTexture;
    const shared = { tD: { value: null }, near: { value: 0 }, far: { value: 0 } };
    this.half = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false });
    this.gather = new THREE.ShaderMaterial({
      uniforms: { ...shared, tanH: { value: new THREE.Vector2() }, reach: { value: new THREE.Vector2(60, 30) }, sun: { value: new THREE.Vector3() } }, vertexShader: VERT, defines: { AO: touch ? 9 : 16, RAY: touch ? 14 : 26 },
      fragmentShader: DEPTH + `uniform vec2 tanH,reach; uniform vec3 sun;
        // 반해상도 픽셀 중심은 깊이 텍셀 경계에 걸린다. 1/4 텍셀 밀어 늘 같은 텍셀을 고르고 그 중심으로 위치를 구한다. 아니면 GPU 반올림에 따라 가로줄 그림자가 생긴다
        vec3 pos(vec2 u){ vec2 n=vec2(textureSize(tD,0)); u=(floor(u*n+.25)+.5)/n; float d=dist(u); return vec3((u*2.-1.)*tanH*d, -d); }
        void main(){
          vec3 p=pos(vUv), n=normalize(cross(dFdx(p),dFdy(p))); float dz=-p.z;
          float ig=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))), occ=0.;
          if(dz<reach.x){ for(int i=0;i<AO;i++){
            float a=(float(i)+ig)*2.39996, r=(float(i)+.5+ig*.5)/float(AO); r*=r;
            vec2 o=vec2(cos(a),sin(a))*r*.85/(dz*tanH); o=clamp(o,-.12,.12);
            vec3 q=pos(vUv+o*.5)-p; float l=length(q)+1e-4;
            occ+=max(0.,dot(q/l,n)-.12)*smoothstep(1.1,.15,l); }
            occ=clamp(occ/float(AO)*2.6,0.,1.)*smoothstep(reach.x,reach.y,dz); }
          float ray=0.; vec2 st=(sun.xy-vUv)/float(RAY); vec2 u=vUv+st*ig;
          if(sun.z>0.) { for(int i=0;i<RAY;i++){ if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.) ray+=smoothstep(70.,170.,dist(u)); u+=st; }
            ray=ray/float(RAY)*sun.z*exp(-length((sun.xy-vUv)*vec2(tanH.x/tanH.y,1.))*1.7); }
          gl_FragColor=vec4(occ,ray,0.,1.); }`,
    });
    this.mix = new THREE.ShaderMaterial({
      uniforms: { ...shared, tC: { value: null }, tL: { value: null }, px: { value: new THREE.Vector2() }, sunColor: { value: new THREE.Color(sunColor).multiplyScalar(ray) }, reach: this.gather.uniforms.reach }, vertexShader: VERT, defines: soft ? { SOFT: 1 } : {},
      fragmentShader: DEPTH + `uniform sampler2D tC,tL; uniform vec2 px,reach; uniform vec3 sunColor;
        void main(){ float d=dist(vUv), w=0.; vec2 s=vec2(0.);
          #ifdef SOFT
          if(d>reach.x){ for(int i=0;i<4;i++) s.y+=texture2D(tL,vUv+vec2(i&1,i>>1)*px*2.-px).g; w=4.; } else // 먼 곳은 접촉 그림자가 없으니 빛줄기만 4번 읽는다
          #endif
          for(int y=-2;y<2;y++) for(int x=-2;x<2;x++){ vec2 u=vUv+(vec2(x,y)+.5)*px; float k=exp(-abs(dist(u)-d)*3./(1.+d*.1))+1e-3; s+=texture2D(tL,u).rg*k; w+=k; }
          s/=w; vec3 c=min(texture2D(tC,vUv).rgb,vec3(5.)); // 유리 반짝임이 화면을 덮지 않게
          c*=mix(vec3(1.),vec3(.16,.12,.13),s.x); c+=sunColor*s.y*.5;
          gl_FragColor=vec4(c,1.); }`,
    });
    this.quad = new FullScreenQuad();
  }
  setSize(w, h) { this.target.setSize(w, h); this.half.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); this.mix.uniforms.px.value.set(2 / w, 2 / h); }
  render(r, write) {
    r.setRenderTarget(this.target); r.render(this.scene, this.camera);
    const c = this.camera, g = this.gather.uniforms, m = this.mix.uniforms, t = Math.tan(c.fov * Math.PI / 360);
    g.tD.value = m.tD.value = this.depth; g.near.value = m.near.value = c.near; g.far.value = m.far.value = c.far; g.tanH.value.set(t * c.aspect, t);
    const front = c.getWorldDirection(this.v).dot(this.sunDir);
    const p = this.v.copy(this.sunDir).multiplyScalar(100).add(c.position).project(c); g.sun.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, Math.max(0, Math.min(1, (front - 0.25) * 2.5)));
    this.quad.material = this.gather; r.setRenderTarget(this.half); this.quad.render(r);
    m.tC.value = this.target.texture; m.tL.value = this.half.texture;
    this.quad.material = this.mix; r.setRenderTarget(write); this.quad.render(r);
  }
}

// 거리마다 번지는 반지름(화면 너비 기준)
// focus가 있으면 접사 렌즈처럼 초점 거리에서 멀어질수록 앞뒤가 함께 풀린다
const COC = `uniform float near0,far0,far1,blur,focus;
  float coc(float d){
    #ifdef SOFT
    if(focus>0.) return max(clamp((focus/d-1.25)/1.1,0.,1.), clamp((.5-focus/d)/.5,0.,1.))*blur;
    #endif
    return max((1.-smoothstep(near0,near0*2.,d))*.006, smoothstep(far0,far1,d)*blur); }
`;
class LensPass extends Pass {
  constructor(camera, light, soft) {
    super(); this.camera = camera; this.light = light;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tC: { value: null }, tD: { value: null }, near: { value: 0 }, far: { value: 0 }, near0: { value: 1.4 }, far0: { value: 55 }, far1: { value: 165 }, blur: { value: 0.0022 }, speed: { value: 0 }, asp: { value: 1 }, tS: { value: null }, focus: { value: 0 } },
      vertexShader: VERT, defines: soft ? { SOFT: 1 } : {},
      // 초점은 길 전체에 맞춘다. 렌즈 코앞과 아주 먼 배경만 살짝 부드럽다. 선명한 픽셀은 바로 통과해서 빠르다
      fragmentShader: DEPTH + COC + `uniform sampler2D tC,tS; uniform float speed,asp;
        void main(){
          float d0=dist(vUv), c0=coc(d0); vec3 col=texture2D(tC,vUv).rgb;
          #ifdef SOFT
          if(d0>far0){ if(c0>.0003){ vec4 s=vec4(0.); // 먼 곳은 반 크기 그림에서 번지게 한다. 결이 매끈하고 읽는 횟수도 적다
            vec3 lo=vec3(9.), hi=vec3(0.);
            for(int i=17;i>=0;i--){ float r=sqrt((float(i)+.5)/18.)*c0, a=float(i)*2.39996; vec4 q=texture2D(tS,vUv+vec2(cos(a),sin(a)*asp)*r); s+=q; lo=min(lo,q.rgb); hi=max(hi,q.rgb);
              if(i==12&&all(lessThan(hi-lo,lo*.03))) break; } // 둘레 여섯 곳이 거의 같은 맨하늘은 여기서 끝낸다
            if(s.a>.01) col=mix(col,s.rgb/s.a,smoothstep(.0003,.0014,c0)); } } else
          #endif
          if(c0>.0004){ vec3 sum=col; float wt=1.;
            for(int i=1;i<16;i++){ float r=sqrt(float(i)/16.)*c0, a=float(i)*2.39996; vec2 u=vUv+vec2(cos(a),sin(a)*asp)*r;
              float w=smoothstep(0.,.0006,coc(dist(u))); sum+=min(texture2D(tC,u).rgb,vec3(6.))*w; wt+=w; }
            col=sum/wt; }
          vec2 q=vUv-vec2(.5,.45); float e=smoothstep(.45,.85,length(q))*speed;
          if(e>.01){ vec3 b=col; for(int i=1;i<7;i++) b+=min(texture2D(tC,vUv-q*e*.045*float(i)/7.).rgb,vec3(6.)); col=mix(col,b/7.,min(1.,e*3.)); }
          gl_FragColor=vec4(col,1.); }`,
    });
    if (soft) { // 색에 흐린 정도를 곱해 반 크기로 줄인다. 초점이 맞은 앞쪽 사물의 색은 번져 나오지 않는다
      this.half = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); this.mat.uniforms.tS.value = this.half.texture;
      this.shrink = new THREE.ShaderMaterial({ uniforms: this.mat.uniforms, vertexShader: VERT, fragmentShader: DEPTH + COC + `uniform sampler2D tC;
        void main(){ ivec2 b=ivec2(gl_FragCoord.xy)*2, m=textureSize(tC,0)-1; vec2 n=vec2(m+1); vec4 s=vec4(0.);
          for(int i=0;i<4;i++){ ivec2 q=min(b+ivec2(i&1,i>>1),m); float d=dist((vec2(q)+.5)/n), w=d>far0?smoothstep(0.,.0006,coc(d)):0.; s+=vec4(min(texelFetch(tC,q,0).rgb,vec3(6.)),1.)*w; }
          gl_FragColor=s*.25; }` });
    }
    this.quad = new FullScreenQuad(this.mat);
  }
  setSize(w, h) { this.half?.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); }
  render(r, write, read) {
    const u = this.mat.uniforms; u.tC.value = read.texture; u.tD.value = this.light.depth; u.near.value = this.camera.near; u.far.value = this.camera.far; u.asp.value = this.camera.aspect;
    if (this.half) { this.quad.material = this.shrink; r.setRenderTarget(this.half); this.quad.render(r); this.quad.material = this.mat; }
    r.setRenderTarget(write); this.quad.render(r);
  }
}

// 마지막 패스: 톤 매핑한 색에서 윤곽을 살리고(샤프닝), 색을 또렷하게 다듬는다
class FinishPass extends Pass {
  constructor(sat) {
    super(); this.needsSwap = false;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tC: { value: null }, px: { value: new THREE.Vector2() }, sat: { value: sat } }, vertexShader: VERT, depthTest: false, depthWrite: false,
      fragmentShader: `uniform sampler2D tC; uniform vec2 px; uniform float sat; varying vec2 vUv;
        // 아주 밝은 곳만 눌러 볕 받은 흰 차의 로고와 형태를 살린다. 어두운 곳과 중간 색은 그대로다
        vec3 T(vec2 o){ vec3 c=max(texture2D(tC,vUv+o*px).rgb,vec3(0.)); float l=max(c.r,max(c.g,c.b)), e=max(l-.8,0.); c*=(l-e+e/(1.+e*.7))/max(l,1e-4); return sqrt(toneMapping(c)); }
        void main(){
          vec3 c=T(vec2(0.)), n=T(vec2(0.,1.)), s=T(vec2(0.,-1.)), e=T(vec2(1.,0.)), w=T(vec2(-1.,0.));
          vec3 lo=min(c,min(min(n,s),min(e,w))), hi=max(c,max(max(n,s),max(e,w)));
          vec3 k=sqrt(clamp(min(lo,1.-hi)/max(hi,1e-3),0.,1.))*-.15; c=clamp((c+(n+s+e+w)*k)/(1.+4.*k),0.,1.); // 대비가 큰 곳은 덜 갈아 테두리가 뜨지 않는다
          c=mix(c,c*c*(3.-2.*c),.22); c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,sat);
          c*=1.-.2*smoothstep(.45,.95,length((vUv-.5)*vec2(1.1,1.)));
          c=clamp(c,0.,1.); gl_FragColor=vec4(c*c,1.);
          #include <colorspace_fragment>
          gl_FragColor.rgb+=(fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)/255.; }`,
    });
    this.quad = new FullScreenQuad(this.mat);
  }
  setSize(w, h) { this.mat.uniforms.px.value.set(1 / w, 1 / h); }
  render(r, write, read) { this.mat.uniforms.tC.value = read.texture; r.setRenderTarget(null); this.quad.render(r); }
}

// touch: 휴대폰은 접촉 그림자와 빛줄기 표본을 줄인다
export function createPost(renderer, scene, camera, sunDir, sunColor, { touch = false, sat = 1.14, ray = 1, soft = 0 } = {}) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, depthBuffer: false });
  const composer = new EffectComposer(renderer, target), light = new LightPass(scene, camera, sunDir, sunColor, touch, ray, soft), lens = new LensPass(camera, light, soft);
  composer.addPass(light); composer.addPass(lens);
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.09, 0.6, 0.95)); composer.addPass(new FinishPass(sat));
  return { render: () => composer.render(), passes: composer.passes, lens: lens.mat.uniforms, light, resize: (w, h) => { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); } };
}
