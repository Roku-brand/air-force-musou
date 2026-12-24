// Only adjust the 3D drawing buffer. Hysteresis prevents rapid resolution changes.
export class FrameBudget {
  private scale=1;
  private slow=0;
  private spare=0;
  reset(){this.scale=1;this.slow=this.spare=0}
  sample(dt:number){
    if(dt<=0||dt>.1)return this.scale;
    this.slow=Math.max(0,this.slow+(dt>1/34?dt:-dt*1.4));
    this.spare=Math.max(0,this.spare+(dt<1/52?dt:-dt*4));
    if(this.slow>1.35){
      this.scale=Math.max(.64,this.scale-.12);
      this.slow=this.spare=0;
    }else if(this.spare>5){
      this.scale=Math.min(1,this.scale+.06);
      this.slow=this.spare=0;
    }
    return this.scale;
  }
}
