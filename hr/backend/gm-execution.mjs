import {AsyncLocalStorage} from 'node:async_hooks';

// This context exists only while the delegation service dispatches a server-built command.
const execution=new AsyncLocalStorage();
export function runGrantedCommand(actor,command){return execution.run(actor.userId,command)}
export function operationalActor(actor){
 if(!actor.userId||execution.getStore()!==actor.userId)return actor;
 return {...actor,role:'admin',companies:'*',projects:'*',permissions:{}};
}
