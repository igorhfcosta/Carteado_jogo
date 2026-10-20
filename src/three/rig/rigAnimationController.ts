import type { CharacterSnapshot } from '../players/characterAnimations';

export const animationClips = {
  breathe:{duration:3,priority:1},tableLook:{duration:2,priority:2},posture:{duration:2.4,priority:2},sideLook:{duration:2.1,priority:2},
  thinking:{duration:1.1,priority:3},watchDice:{duration:1.25,priority:3},draw:{duration:.9,priority:4},discard:{duration:.95,priority:4},
  satisfied:{duration:.85,priority:3},frustrated:{duration:1.1,priority:3},surprise:{duration:.8,priority:3},victory:{duration:3.25,priority:5},
} as const;
export type AnimationClipId=keyof typeof animationClips;
export type AnimationMode='automatic'|'manual'|'base';
export interface AnimationChannels {chest:number;roll:number;pitch:number;tilt:number;yaw:number;arms:number;look:'table'|'active'|'dice'|'deck'|'discard'}
const empty=():AnimationChannels=>({chest:0,roll:0,pitch:0,tilt:0,yaw:0,arms:0,look:'table'});
export const smooth=(value:number)=>{const x=Math.max(0,Math.min(1,value));return x*x*(3-2*x);};
const blendKeys=['chest','roll','pitch','tilt','yaw','arms'] as const;

/** One event cursor and one owner per skeleton. No game actions, timers or hidden-card inference. */
export class RigAnimationController {
  mode:AnimationMode='automatic';clip:AnimationClipId|null=null;winner=false;
  channels=empty();private from=empty();private target=empty();
  private previous?:CharacterSnapshot;private highRevision=-1;private epoch='';private retiredEpochs=new Set<string>();
  private started=0;private changeAt=0;private lastTime=0;private pending=false;
  private speed=1;private intensity=1;private repeat=1;private nextIdle=0;private idleIndex=0;
  private dicePending=0;private satisfiedPending=false;private returning=false;
  diagnostics={mode:'automatic',clip:'idle',state:'idle',progress:0,priority:1,eventId:'',conflict:'',executions:0};
  readonly phase:number;readonly characterId:string;
  constructor(phase:number,characterId:string){this.phase=phase;this.characterId=characterId;}
  get manual(){return this.mode!=='automatic';}
  get hideCards(){return this.winner||this.channels.arms>.015;}
  private capture(now:number){Object.assign(this.from,this.channels);this.changeAt=now;}
  private play(clip:AnimationClipId,now:number,manual=false){
    if(!manual&&this.clip&&now<this.started+animationClips[this.clip].duration/this.speed&&animationClips[this.clip].priority>animationClips[clip].priority){this.diagnostics.conflict='priority';return;}
    this.capture(now);this.clip=clip;this.started=now;this.returning=false;this.pending=manual;
    this.diagnostics.executions++;this.diagnostics.conflict='';
  }
  preview(clip:AnimationClipId,options:{speed?:number;intensity?:number;repeat?:number}={}){
    this.mode='manual';this.speed=Math.max(.5,Math.min(1.5,options.speed??1));this.intensity=Math.max(.25,Math.min(1.25,options.intensity??1));this.repeat=Math.max(1,Math.min(3,Math.round(options.repeat??1)));
    this.play(clip,this.lastTime,true);
  }
  stop(base=false){this.mode=base?'base':'automatic';this.capture(this.lastTime);this.clip=null;this.returning=true;this.pending=false;this.repeat=1;this.speed=1;this.intensity=1;this.satisfiedPending=false;this.dicePending=0;}
  reset(){this.stop();this.winner=false;this.previous=undefined;this.highRevision=-1;this.epoch='';this.nextIdle=0;this.idleIndex=0;}
  observe(next:CharacterSnapshot|undefined,now:number,allowed=true){
    if(!next||this.previous===next)return;
    const epoch=next.epoch??'';
    if(epoch===this.epoch&&next.revision!==undefined&&next.revision<this.highRevision)return;
    if(epoch!==this.epoch&&this.retiredEpochs.has(epoch))return;
    let previous=this.previous;
    if(epoch!==this.epoch&&previous){this.retiredEpochs.add(this.epoch);if(this.retiredEpochs.size>8)this.retiredEpochs.delete(this.retiredEpochs.values().next().value!);}
    if(epoch!==this.epoch||previous?.playerId!==next.playerId||(next.dealing&&!previous?.dealing)||(previous&&((next.turn??1)<(previous.turn??1)||next.bought<previous.bought||next.discarded<previous.discarded))){
      this.reset();previous=undefined;this.epoch=epoch;
    }
    if(next.revision!==undefined&&next.revision<this.highRevision)return;
    if(next.revision!==undefined)this.highRevision=next.revision;
    this.previous=next;
    const confirmedWinner=(next.winner||next.place===1)&&!next.automatic;
    if(!previous||next.connected===false||previous.connected===false){
      this.winner=confirmedWinner;this.nextIdle=now+12+this.phase*1.4;return;
    }
    if(confirmedWinner&&!this.winner){
      this.winner=true;this.satisfiedPending=false;this.dicePending=0;
      if(allowed&&!this.manual){this.speed=1;this.intensity=1;this.play('victory',now);this.diagnostics.eventId=`victory:${epoch}:${next.playerId}`;}
      return;
    }
    if(this.manual||!allowed||this.winner||next.placed||next.finished||next.dealing)return;
    const event=(clip:AnimationClipId,id:string)=>{this.speed=1;this.intensity=1;this.play(clip,now);this.diagnostics.eventId=id;};
    if(next.discarded>previous.discarded){event('discard',`discard:${next.discarded}`);this.satisfiedPending=true;}
    else if(next.bought>previous.bought)event('draw',`draw:${next.bought}`);
    else if(next.skipped>previous.skipped)event('frustrated',`skip:${next.skipped}`);
    else if(next.resolved&&(!previous.resolved||next.rollId!==previous.rollId))this.dicePending=now+2;
    else if(next.active&&!previous.active&&next.bot!==false&&!next.rolling)event('thinking',`turn:${next.turn??now}`);
    if(previous.active&&!next.active&&this.clip==='thinking')this.stop();
  }
  tick(now:number,options:{reduced?:boolean;visible?:boolean;cameraStable?:boolean}={}){
    this.lastTime=now;
    if(this.pending){this.capture(now);this.started=now;this.pending=false;}
    const quiet=options.reduced&&!this.manual;
    if(!this.manual&&this.previous?.connected===false){this.clip=null;this.winner=false;}
    if(!this.manual&&this.dicePending&&now>this.dicePending)this.dicePending=0;
    if(!quiet&&!this.manual&&!this.winner&&options.visible!==false&&options.cameraStable!==false&&this.dicePending&&!this.clip){this.dicePending=0;this.play('watchDice',now);}
    let progress=this.clip?(now-this.started)*this.speed/animationClips[this.clip].duration:0;
    if(this.clip&&progress>=1){
      if(this.manual&&this.repeat>1){this.repeat--;this.capture(now);this.started=now;progress=0;}
      else {const finished=this.clip;this.clip=null;this.capture(now);this.returning=true;this.mode=this.mode==='base'?'base':'automatic';this.speed=1;this.intensity=1;
        if(this.satisfiedPending&&!this.winner&&!quiet&&finished==='discard'){this.satisfiedPending=false;this.play('satisfied',now);progress=0;}}
    }
    if(!this.manual&&!quiet&&!this.winner&&!this.clip&&!this.returning&&options.visible!==false&&options.cameraStable!==false&&!this.previous?.dealing&&!this.previous?.finished&&now>=this.nextIdle){
      const cycle=['tableLook','posture','sideLook'] as const;
      this.play(cycle[this.idleIndex++%cycle.length],now);progress=0;this.nextIdle=now+16+this.phase*1.7;
    }
    const t=this.target;t.chest=0;t.roll=0;t.pitch=0;t.tilt=0;t.yaw=0;t.arms=0;t.look='table';
    if(!quiet&&this.mode!=='base'&&options.visible!==false){
      if(this.clip)this.sample(this.clip,Math.max(0,Math.min(1,progress)),t);
      else if(this.winner){t.arms=.64;t.pitch=-1.5;t.chest=-.4;}
      else t.chest=Math.sin(now*1.15+this.phase)*.18;
    }
    const alpha=smooth((now-this.changeAt)/(this.returning ? .32 : .22));
    for(const key of blendKeys)this.channels[key]=this.from[key]+(t[key]-this.from[key])*alpha;
    this.channels.look=t.look;
    if(alpha===1)this.returning=false;
    const d=this.diagnostics;d.mode=this.mode;d.clip=this.clip??(this.winner?'victoryHold':'idle');d.progress=Math.min(1,Math.max(0,progress));d.priority=this.manual?10:this.clip?animationClips[this.clip].priority:1;
    d.state=this.manual?'manual':this.winner?'victory':this.clip&&animationClips[this.clip].priority>=3?'reaction':'idle';
    return this.channels;
  }
  private sample(clip:AnimationClipId,p:number,t:AnimationChannels){
    const envelope=smooth(p/.2)*(1-smooth((p-.72)/.28)),wave=Math.sin(p*Math.PI*2),strength=this.intensity;
    switch(clip){
      case 'breathe':t.chest=Math.sin(p*Math.PI*2)*.35;break;
      case 'tableLook':t.pitch=5*envelope;break;
      case 'posture':t.chest=-1.2*envelope;t.tilt=1.4*envelope;break;
      case 'sideLook':t.yaw=(this.phase<Math.PI?-6:6)*envelope;t.look='active';break;
      case 'thinking':t.pitch=4.5*envelope;t.tilt=2*envelope;t.chest=1.1*envelope;break;
      case 'watchDice':t.pitch=4*envelope;t.chest=.7*envelope;t.look='dice';break;
      case 'draw':t.pitch=3*envelope;t.tilt=-2*envelope;t.chest=.8*envelope;t.look='deck';break;
      case 'discard':t.pitch=2*envelope;t.tilt=1.7*envelope;t.chest=1.1*envelope;t.look='discard';break;
      case 'satisfied':t.pitch=wave*2.8*envelope;t.chest=-.6*envelope;break;
      case 'frustrated':t.pitch=5*envelope;t.chest=1.1*envelope;t.tilt=.8*envelope;break;
      case 'surprise':t.pitch=-4*envelope;t.chest=-1.3*envelope;break;
      case 'victory':{
        const lively=this.characterId==='ana'?1.12:this.characterId==='rogerio'?1.05:.85;
        t.pitch=-3*smooth(p/.12);t.chest=-.8*smooth(p/.15);t.tilt=(this.characterId==='ana'?-2:1)*smooth(p/.15);
        const lift=smooth((p-.1)/.25),pulse=p>.36&&p<.78?Math.sin((p-.36)/.42*Math.PI*4)*.08*lively:0;
        t.arms=(lift+pulse)*(1-.36*smooth((p-.82)/.18));break;
      }
    }
    for(const key of blendKeys)t[key]*=key==='arms'?Math.min(1,strength):strength;
  }
}
