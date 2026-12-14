import {readDefinition} from '../site-actions.js';
export function registerActions(actions){actions.register({...readDefinition(),availability:'bridge',callerOrigins:["https://evidencebridge-climate-b.pages.dev"]})}
