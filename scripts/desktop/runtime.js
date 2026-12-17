AppAPI.request=async path=>{
  const data={
    '/api/segment/jobs':{jobs:[]},'/api/ai/operations':{operations:[]},
    '/api/consents':{},'/api/track':{},'/api/usage':{rows:[]},
    '/api/service-info':{operator:'电脑离线预览'},
    '/api/membership':{plans:[],orders:[],account:{type:'credits',remaining:0,held:0},sale:{available:false}}
  }[path];
  return data?Response.json(data):Response.json({error:'电脑演示不连接服务器'},{status:503});
};
