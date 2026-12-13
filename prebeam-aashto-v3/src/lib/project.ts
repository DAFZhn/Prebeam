interface ProjectContext {
  account:string;
  company:boolean;
  tool:string;
  project?:string;
  projectTitle?:string;
  title?:string;
  editable?:boolean;
  calculation?:string;
  version?:number;
  state?:object;
}
const data=typeof document==="undefined" ? null : document.getElementById("project-data");
export const projectContext:ProjectContext | null=data?.textContent ? JSON.parse(data.textContent) : null;
