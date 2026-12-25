// Intended solution per level, executed by audit.mjs controller.
// to/hop/slow/jumpAt/wait/leftTo/upTo steps; final push to door is automatic.
export const SOLUTIONS=[
 [{to:900,jumpAt:[825]},{to:1200,slow:100}],                       //1 brake, gate slow, pop jump, slow spikes
 [{to:280},{hopTo:700,to:700,hop:true,hopAlways:true},{to:820},{wait:1.2},{to:1200,jumpAt:[970]}],   //2 hop crack, bait wait, jump landed+pop
 [{to:420,slow:100},{to:760,slow:100},{to:1440,jumpAt:[1210]}],                          //3 slow spikes, brake gate, momentum fast gate, pop
 [{to:270},{wait:1.1},{to:700,jumpAt:[]},{to:800},{wait:1.1},{to:1000},{wait:1.2},{to:1040},{wait:1.4},{to:1440,jumpAt:[1240]},{leftTo:1365}], //4 bait x3 (approx, tune)
 [{to:215},{hopTo:1180,to:1180,hop:true},{to:1100},{to:1250,slow:100},{to:1600,jumpAt:[1320]}],                        //5 melt hop chain
 [{to:1440,jumpAt:[580,1085]}],                                                                 //6 shrink, pop, grow, break, fall to door (bait lower?)
 [{to:700,jumpAt:[640]},{leftTo:700},{to:900,jumpAt:[690]},{to:1080,jumpAt:[900]},{to:1440,slow:100}],     //7 mirror jump back spikes, coin jump, slow gate (fake door jump?)
 [{to:1200,jumpAt:[350,970]},{to:1920,slow:100}],                                                             //8 freeze run, pops, brake gate
 [{to:340},{hopTo:760,to:760,hop:true,hopAlways:true},{to:1440,jumpAt:[980,1220]}],                      //9 crack hop, snowball jump, pop
 [{to:260},{hopTo:760,to:760,hop:true,hopAlways:true},{to:820},{wait:1.1},{to:1200,jumpAt:[845,1120]},{to:1500,hop:true,hopFrom:1205},{to:1920,jumpAt:[1655]}], //10
 [{to:560,slow:100},{to:900,jumpAt:[640]},{to:1000},{wait:1.1},{to:1440,jumpAt:[990,1180]}], //11
 [{to:1440,jumpAt:[1080,1245]}],                                                           //12 grow break fall, ball jump, pop
 [{to:1200,slow:100},{to:1440,jumpAt:[1245]}],                                                       //13 ceiling slow spikes, pop
 [{to:1150,slow:100},{to:1440,jumpAt:[1140]}],                                                       //14 momentum portal, slow gate, fake jump
 [{to:2400,jumpAt:[645,1595,2145]}],                                                       //15 avalanche pops, brake gate
 [{to:520},{wait:1.1},{leftTo:430},{wait:0.9},{to:520},{wait:1.1},{leftTo:430},{wait:0.9},{to:520},{wait:0.6},{leftTo:450},{wait:1.7},{to:900},{wait:1.2},{to:1440,jumpAt:[1170]}],                  //16 thaw stand (icicle?), bait, pop
 [{climb:[215,1130]},{climb:[470,1060]},{climb:[710,990]},{climb:[470,920]},{climb:[215,850]},{climb:[470,780]},{climb:[710,710]},{climb:[470,640]},{climb:[710,570]},{climb:[710,500]},{climb:[710,430]},{climb:[710,360]},{climb:[710,290]},{to:960,jumpAt:[640]}],                                                                       //17 melt climb
 [{to:700,jumpAt:[470]},{to:1450,jumpAt:[800]},{to:1920,jumpAt:[1505,1705]}],                                              //18 saw jump, brake gate slow segment?
 [{to:2040,jumpAt:[1825]}],                                                                //19 sizes, spring, pop
 [{to:280},{hopTo:820,to:820,hop:true,hopAlways:true},{to:1200,jumpAt:[1190]},{to:1760,hop:true,hopFrom:1350},{to:2100,jumpAt:[1985]},{to:2400,slow:100}], //20
 [{wait:2.7},{to:1240,hop:true,hopFrom:680},{to:1620,jumpAt:[1520]},{wait:1.2},{to:1920}],                       //21 gust timing melt
 [{to:1350},{leftTo:1280},{wait:1.2},{to:1920,jumpAt:[1690]}],                                                           //22 tailwind brake gate bait pop
 [{to:680},{hopTo:1180,to:1180,hop:true,hopAlways:true,hopAlways:true},{to:1800,jumpAt:[1420]},{hopTo:2280,to:2280,hop:true,hopAlways:true},{to:2880,jumpAt:[2520]}], //23
 [{to:1650,slow:100},{to:1920,jumpAt:[1655]}],                                                       //24 gravity gates bait pop
 [{climb:[215,1310]},{climb:[470,1240]},{climb:[710,1170]},{climb:[470,1100]},{climb:[215,1030]},{climb:[215,960]},{climb:[215,840]},{climb:[470,770]},{climb:[710,700]},{climb:[470,630]},{climb:[710,560]},{climb:[710,490]},{climb:[710,420]},{climb:[710,350]},{climb:[710,280]},{to:960,jumpAt:[640]}],                                                                       //25 peak climb
 [{to:215},{hopTo:1550,to:1550,hop:true},{to:1920,jumpAt:[1660]}],                                  //26 melt sprint
 [{to:660},{wait:1.1},{leftTo:560},{wait:0.9},{to:660},{wait:1.1},{leftTo:560},{wait:0.9},{to:660},{wait:0.6},{to:2400,jumpAt:[2120]}],                                            //27 thaw, break, shrink, pop
 [{wait:0},{to:1240,hop:true,hopFrom:300},{to:1920,jumpAt:[1560]}],                  //28 blink mirror pop
 [{to:780},{hopTo:1280,to:1280,hop:true,hopAlways:true},{to:2000,jumpAt:[1520,1970]},{to:2400,hop:true,hopFrom:2030},{to:2700},{leftTo:2485}], //29 chase spring door flee
 [{to:280},{hopTo:820,to:820,hop:true,hopAlways:true},{to:1580},{wait:2.0},{to:2420},{wait:1.2},{to:2460},{wait:1.2},{to:2560},{wait:1.4},{to:2880,jumpAt:[2680]}], //30
];
