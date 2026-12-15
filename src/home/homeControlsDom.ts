export interface NativeFooterControls {footer:HTMLElement;wrapper:HTMLElement;groups:readonly HTMLElement[];spacer:HTMLElement}
const grow=(element:HTMLElement)=>{try{return Number(element.ownerDocument.defaultView?.getComputedStyle?.(element).flexGrow??element.style.flexGrow)||0;}catch{return 0;}};
/** The box the footer must span: the root's, or the viewport's for the document element (the game page has no full-screen root of ours). */
const area=(root:HTMLElement)=>{if(root!==root.ownerDocument.documentElement)return root.getBoundingClientRect();const width=root.clientWidth,height=root.clientHeight;return {width,height,bottom:height};};
function discover(root:HTMLElement,measure:boolean):NativeFooterControls|null {
    const footer=root.ownerDocument.getElementById('Footer');
    if(!footer||footer.children.length!==1)return null;
    const wrapper=footer.firstElementChild as HTMLElement,children=[...wrapper.children] as HTMLElement[];
    const spacers=children.filter(e=>e.children.length===0&&!e.textContent?.trim()&&grow(e)>0);
    if(spacers.length!==1)return null;
    const groups=children.filter(e=>e!==spacers[0]);
    if(!groups.length||groups.some(e=>e.children.length!==2||!e.children[0].querySelector('img,svg,[role="img"]')||!e.children[1].textContent?.trim()))return null;
    if(measure){const f=footer.getBoundingClientRect(),r=area(root);if(r.width<=0||r.height<=0||f.width<r.width*.9||f.height<=0||f.height>r.height*.3||Math.abs(f.bottom-r.bottom)>2)return null;}
    return {footer,wrapper,groups,spacer:spacers[0]};
}
export const discoverNativeFooter=(root:HTMLElement):NativeFooterControls|null=>discover(root,true);
/** Read native hint groups without taking a styling lease. */
export const homeFooterGroups=(doc:Document):readonly HTMLElement[]=>discoverNativeFooter(doc.documentElement)?.groups??[];
interface Claim {before:string|null;value:string;owners:Set<symbol>}
const claims=new WeakMap<HTMLElement,Map<string,Claim>>();
type Markers=Map<HTMLElement,Map<string,string>>;
/** Share only our marker writes; native content, layout rules and handlers are never replaced. */
export function acquireHomeFooter(root:HTMLElement,onAvailability:(ready:boolean)=>void):{suspend(value:boolean):void;dispose():void;shared():boolean} {
    const token=Symbol('home-footer'),doc=root.ownerDocument,view=doc.defaultView;
    let owned:Markers=new Map(),bound:HTMLElement|null=null,stopped=false,suspended=false,queued=false,ready:boolean|undefined,measure=true;
    const release=(element:HTMLElement,name:string)=>{const map=claims.get(element),claim=map?.get(name);if(!claim)return;claim.owners.delete(token);if(claim.owners.size)return;if(element.getAttribute(name)===claim.value){if(claim.before===null)element.removeAttribute(name);else element.setAttribute(name,claim.before);}map!.delete(name);if(!map!.size)claims.delete(element);};
    const apply=(next:Markers)=>{
        for(const [element,attrs] of owned)for(const name of attrs.keys())if(!next.get(element)?.has(name))release(element,name);
        for(const [element,attrs] of next)for(const [name,value] of attrs){let map=claims.get(element);if(!map){map=new Map();claims.set(element,map);}let claim=map.get(name);if(!claim){claim={before:element.getAttribute(name),value,owners:new Set()};map.set(name,claim);}claim.value=value;claim.owners.add(token);if(element.getAttribute(name)!==value)element.setAttribute(name,value);}
        owned=next;
    };
    const update=()=>{
        if(stopped)return;
        const next:Markers=new Map(),footer=doc.getElementById('Footer'),controls=suspended?null:discover(root,measure||footer!==bound);if(footer!==bound){if(bound)sizeObserver?.unobserve(bound);if(footer)sizeObserver?.observe(footer);}measure=!controls;bound=footer;
        const mark=(node:HTMLElement,name:string,value:string)=>{if(!next.has(node))next.set(node,new Map());next.get(node)!.set(name,value);};
        if(controls){mark(controls.footer,'data-gh-footer','true');mark(controls.wrapper,'data-gh-footer-wrapper','true');const before=controls.groups.filter(e=>[...controls.wrapper.children].indexOf(e)<[...controls.wrapper.children].indexOf(controls.spacer)),after=controls.groups.filter(e=>!before.includes(e));for(const [side,groups] of [['start',before],['end',after]] as const)groups.forEach((group,index)=>{mark(group,'data-gh-footer-side',side);mark(group,'data-gh-footer-edge',groups.length===1?'single':index===0?'first':index===groups.length-1?'last':'middle');});
            // One centred pill (Michael, 2026-12-15): every group's place in the whole run, and the spacer the CSS hides.
            const all=[...before,...after];all.forEach((group,index)=>mark(group,'data-gh-footer-run',all.length===1?'single':index===0?'first':index===all.length-1?'last':'middle'));mark(controls.spacer,'data-gh-footer-spacer','true');}
        apply(next);const value=!!controls;if(value!==ready){ready=value;onAvailability(value);}
    };
    const schedule=()=>{if(stopped||suspended||queued)return;queued=true;void Promise.resolve().then(()=>{queued=false;update();});};
    const observer=view?.MutationObserver?new view.MutationObserver(records=>{if(records.some(record=>{
        if(record.type!=='childList'&&record.type!=='characterData')return false;
        if(!bound?.isConnected||bound.contains(record.target))return true;
        return [...record.addedNodes,...record.removedNodes].some(node=>node.nodeType===1&&((node as Element).id==='Footer'||owned.has(node as HTMLElement)||!!(node as Element).querySelector('#Footer')||!!bound&&node.contains(bound)));
    }))schedule();}):undefined;
    observer?.observe(doc.body,{childList:true,subtree:true,characterData:true});
    // Position-only native enter transitions do not notify ResizeObserver. A failed first read must not stay cached.
    const settlingEvents=['transitionend','animationend','transitioncancel','animationcancel'] as const;
    const recover=()=>{if(stopped||suspended||ready)return;measure=true;schedule();};
    let paintFrame:number|undefined;
    const cancelPaint=()=>{if(paintFrame!==undefined){view?.cancelAnimationFrame(paintFrame);paintFrame=undefined;}};
    const nextFrame=()=>{if(stopped||suspended||ready||paintFrame!==undefined||!view?.requestAnimationFrame)return;paintFrame=view.requestAnimationFrame(()=>{paintFrame=undefined;recover();});};
    for(const type of settlingEvents)doc.addEventListener(type,recover,true);
    const sizeObserver=view?.ResizeObserver?new view.ResizeObserver(()=>{measure=true;schedule();}):undefined;sizeObserver?.observe(root);
    const resize=()=>{measure=true;schedule();};view?.addEventListener('resize',resize);update();nextFrame();
    return {shared(){return !!bound&&[...(claims.get(bound)?.get('data-gh-footer')?.owners??[])].some(owner=>owner!==token);},suspend(value){if(stopped||suspended===value)return;suspended=value;cancelPaint();measure=true;update();nextFrame();},dispose(){if(stopped)return;stopped=true;cancelPaint();for(const type of settlingEvents)doc.removeEventListener(type,recover,true);observer?.disconnect();sizeObserver?.disconnect();view?.removeEventListener('resize',resize);apply(new Map());}};
}
