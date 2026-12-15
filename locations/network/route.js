// A route is a proposal. Past trips and clues never create an edge.
function makePlanner(data){
  const graph=Object.fromEntries(Object.keys(data.nodes).map(id=>[id,[]]));
  for(const edge of data.edges){
    graph[edge.start].push(edge);
    if(edge.both)graph[edge.end].push({...edge,start:edge.end,end:edge.start});
  }
  function route(start,end,enabled,avoidWeather=false){
    const paths=new Map([[start,[]]]), queue=[start];
    for(const id of queue){
      if(id===end)return paths.get(id);
      for(const edge of graph[id]){
        if(avoidWeather&&edge.constraints.includes("天气"))continue;
        if(!edge.routable||!enabled.includes(edge.mode)||paths.has(edge.end))continue;
        paths.set(edge.end,[...paths.get(id),edge]);
        queue.push(edge.end);
      }
    }
    return null;
  }
  return {graph,route};
}
if(typeof module!=="undefined")module.exports=makePlanner;
