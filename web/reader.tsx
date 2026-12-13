import {useState} from 'react'
const pages=[['sky','小兔说：「我们去找云住的地方吧。」于是他们沿着山坡，一直走到草尖碰到天空。'],['sign','木牌上什么也没写。小熊用手指画了一扇门。风一吹，门开了。'],['reading','门后是一本摊开的书。每翻一页，天上就多一朵奇形怪状的云。'],['sky','小兔把书合上，靠着小熊坐下来。「明天，换我们来画下一页。」']]
export function Reader({back,label}){
 const [n,turn]=useState(0)
 return <section className="story"><h2>云住在哪里？</h2><img src={'/'+pages[n][0]+'.png'} alt=""/><p>{pages[n][1]}</p><div className="row"><button disabled={!n} onClick={()=>turn(n-1)}>上一页</button><small>{n+1} / {pages.length}</small>{n===pages.length-1?<button onClick={back}>{label}</button>:<button onClick={()=>turn(n+1)}>下一页</button>}</div></section>
}
