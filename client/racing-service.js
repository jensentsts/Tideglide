const requestedLines=new WeakSet();
function prepareRacingLines(course){
 if(!window.tideService||requestedLines.has(course))return;
 requestedLines.add(course);
 fetch('/api/courses/'+course.id+'/racing-lines').then(response=>{
  if(!response.ok)throw Error(response.status);
  return response.json();
 }).then(lines=>{
  const keys=[MAIN_LINE,...course.topology.branches.map(b=>b.id)];
  if(keys.every(k=>lines[k]?.step>0&&Array.isArray(lines[k].values)&&lines[k].values.length>=6))course.racingLines=lines;
 }).catch(()=>requestedLines.delete(course));
}
