/* Isolated Gauntlet room persistence, using generation checks for every write. */
'use strict';

const clone=value=>structuredClone(value);

function createMemoryRoomStore(){
  const entries=new Map();
  return {
    async load(code){const entry=entries.get(code);return entry?clone(entry):null;},
    async create(room){if(entries.has(room.code))return false;entries.set(room.code,{room:clone(room),generation:'1'});return true;},
    async save(room,generation){const current=entries.get(room.code);if(!current||current.generation!==generation)return false;entries.set(room.code,{room:clone(room),generation:String(Number(generation)+1)});return true;}
  };
}

function createCloudRoomStore(bucket){
  if(!bucket||typeof bucket.file!=='function')throw Error('A private room storage bucket is required.');
  const cache=new Map();
  const objectName=code=>{
    if(!/^[A-F0-9]{6}$/.test(code))throw Error('Invalid room identifier.');
    return 'shared-rooms/v1/'+code+'.json';
  };
  const missing=error=>Number(error?.code)===404;
  const conflict=error=>Number(error?.code)===412;
  async function load(code){
    const name=objectName(code),file=bucket.file(name);
    // Pin the downloaded bytes to the generation returned by metadata.
    // A concurrent write cannot produce a mismatched room and generation.
    for(let attempt=0;attempt<3;attempt++){
      let metadata;
      try{[metadata]=await file.getMetadata();}catch(error){if(missing(error))return null;throw error;}
      const generation=String(metadata.generation||'');
      if(!/^\d+$/.test(generation))throw Error('Room storage returned no generation.');
      const cached=cache.get(code);
      if(cached?.generation===generation)return clone(cached);
      try{
        const [bytes]=await bucket.file(name,{generation}).download();
        const room=JSON.parse(bytes.toString('utf8'));
        if(room.code!==code||room.schemaVersion!==1)throw Error('Unsupported saved room.');
        const record={room,generation};
        cache.delete(code);cache.set(code,record);
        if(cache.size>256)cache.delete(cache.keys().next().value);
        return clone(record);
      }catch(error){if(!missing(error))throw error;}
    }
    throw Error('The room changed repeatedly while loading. Please retry.');
  }
  async function write(room,generation){
    try{
      await bucket.file(objectName(room.code)).save(JSON.stringify(room),{
        resumable:false,contentType:'application/json',validation:'crc32c',
        preconditionOpts:{ifGenerationMatch:generation}
      });
      cache.delete(room.code);
      return true;
    }catch(error){if(conflict(error))return false;throw error;}
  }
  return {load,create:room=>write(room,0),save:(room,generation)=>write(room,generation)};
}

module.exports={createMemoryRoomStore,createCloudRoomStore};

