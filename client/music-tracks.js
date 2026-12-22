const TIDE_MUSIC_TRACKS = (function(){
  const E=TideMusicEngine;
  function song0(){return E.composeSong({"id":"beacon-bay","courseIndex":0,"name":"灯塔湾","en":"BEACON BAY","palette":["#5597b6","#ffc99e","#ffe4a3","#289198","#c4f1dd"]},
    {"title":"向风借一秒","bpm":144,"base":60,"key":"C Major","voice":"fluteLead","bass":"slapBass","chords":"15644551","bridge":"6245","theme":"5-568--5 2---.235 6-658--6 4---.345 6-658--9 7-5-2-35 5-432--7 8-----..","middle":"3-6-6-53 4--32-34 6-8-9-86 7---5-..","steps":"0368be","turn":"4655","solo":"4--68-64 3-6--853 2-5-7-9- 7--5....","ending":"6-858--9 7-5-9-87 5-432-57 8----.35","scene":{"feel":"港湾卡利普索","form":"AVBRCF","sway":0.035,"fx":[0.5,0.16,0.13,0.21,5600,0.11],"instruments":["surfGuitar","nylonPluck","steelPan","warmPad"],"voicing":"sixth","rhythm":["036a","068e","26ae","036b","02368abe","02131201"],"back":["rim","4c"],"kit":[["shaker","02468ace",0.24],["wood","36b",0.33],["tamb","26ae",0.19]],"call":["steelPan","5.38.53.","..35.853",0.64],"open":"clockChime","trim":0.94}});}
  function song2(){return E.composeSong({"id":"aurora-sound","courseIndex":2,"name":"极光港","en":"AURORA SOUND","palette":["#101c45","#7993ab","#d7f4db","#60738d","#6d8996"]},
    {"title":"夜航信号","bpm":138,"base":58,"key":"Bb Major","voice":"fluteLead","bass":"subSynthBass","chords":"46153451","bridge":"2635","theme":"6----5.3 8---6-5- 3----2.1 2---.356 7----5.3 6---4-3- 2-5--7-9 8-----..","middle":"4-6--4-2 3-6--8-6 5-7--9-7 5---2-..","steps":"06ad","turn":"4265","solo":"8-----64 9---6-42 3--68--9 7---....","ending":"7---9-75 8--64-36 9--75-79 8------.","scene":{"feel":"夜港 · 极光氛围电子","form":"ACBRVF","sway":0,"fx":[0.75,0.38,0.26,0.4,6500,0.1],"instruments":["rhodesEP","glassPluck","crystalBell","auroraPad"],"voicing":"ninth","rhythm":["07a","06d","069c","038b","0245689bce","0321320312"],"back":["brush","8"],"kit":[["shaker","023568abde",0.19],["sleigh","26ae",0.14],["rim","7d",0.18]],"call":["glassPluck","8..5..3.","..6..3..",0.62],"open":"crystalBell","trim":0.95}});}
  function song10(){return E.composeSong({"id":"brookborough","courseIndex":10,"name":"溪桥小镇","en":"BROOKBOROUGH","palette":["#71a7b7","#fae3bc","#ffedbc","#a6ad92","#b79572"]},
    {"title":"末班渡轮","bpm":137,"base":60,"key":"C Major","voice":"accordion","bass":"uprightBass","chords":"12516451","bridge":"2345","theme":"3-53.123 4-64.234 5-72-3-2 3---1-.. 3-63.356 4-84.456 5-72-432 1----...","middle":"2-4-6--4 3-5-7--5 4-6-8--6 5-72--..","steps":"048be","turn":"2145","solo":"2-46-4-2 3-58-5-3 4-68-6-4 5-72....","ending":"3-68.356 4-86.456 5-79-752 1----.12","scene":{"feel":"钟楼街市 · 手风琴摇摆舞曲","form":"AVBRCF","sway":0.128,"fx":[0.667,0.12,0.09,0.18,4000,0.075],"instruments":["fiddle","nylonPluck","mandolin","warmPad"],"voicing":"sixth","rhythm":["08","08a","246ace","246ace","02468ace","12031021"],"back":["brush","4c"],"kit":[["ride","0468ce",0.38],["wood","28a",0.36],["brush","26ae",0.23]],"call":["pizzicato","..3.5.3.","..4.6.4.",0.65],"open":"clockChime","trim":1.3}});}
  // Lazy compilation by courseIndex, including tracks in the coastal and peaks groups.
  const builders = {
    0: song0,
    ...TIDE_MUSIC_COASTAL,
    2: song2,
    ...TIDE_MUSIC_PEAKS,
    10: song10
  };
  const compiled = new Map();

  function hasTrack(courseIndex) {
    return Object.hasOwn(builders, courseIndex);
  }

  function getTrack(courseIndex) {
    if (!hasTrack(courseIndex)) return null;
    if (!compiled.has(courseIndex)) compiled.set(courseIndex, builders[courseIndex]());
    return compiled.get(courseIndex);
  }

  return {
    courseIds: Object.keys(builders).map(Number).sort((a, b) => a - b),
    hasTrack,
    getTrack
  };
})();
