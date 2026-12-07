export function summarizeCampusFaro(rows,chapters){
 if(!Array.isArray(rows)||!Array.isArray(chapters)||!chapters.length)return null;
 const byChapter=new Map(rows.map(row=>[row.chapter,row]));
 const completed=chapters.filter(chapter=>byChapter.get(chapter.n)?.status==="completed").length;
 const pendingDrafts=chapters.filter(chapter=>byChapter.get(chapter.n)?.status==="draft");
 pendingDrafts.sort((a,b)=>new Date(byChapter.get(b.n).updated_at)-new Date(byChapter.get(a.n).updated_at));
 const finishDraft=completed===chapters.length&&byChapter.get(13)?.status==="draft";
 const next=pendingDrafts[0]||chapters.find(chapter=>byChapter.get(chapter.n)?.status!=="completed")||(finishDraft?{n:13,title:"Evaluación final"}:null);
 return {total:chapters.length,completed,percent:Math.round(completed*100/chapters.length),drafts:pendingDrafts.length+(finishDraft?1:0),next:next?{id:next.n,title:next.title}:null};
}
