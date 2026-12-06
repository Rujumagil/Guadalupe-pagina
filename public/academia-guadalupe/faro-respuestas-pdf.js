// Creates the downloadable PDF on the student's device. Workbook text never leaves the page.
const WIDTH=595, HEIGHT=842, SCALE=2, MARGIN=49, BOTTOM=775;

export function faroPdfAnswers(fields){
 return fields.flatMap(({label,input})=>{
  const value=input.type==="checkbox"?(input.checked?"Sí":""):input.value.trim();
  return value?[{label,value}]:[];
 });
}

function linesFor(ctx,text,max){
 const lines=[];
 for(const paragraph of text.replace(/\r\n?/g,"\n").split("\n")){
  let line="";
  for(const word of paragraph.split(/\s+/).filter(Boolean)){
   const full=line?line+" "+word:word;
   if(ctx.measureText(full).width<=max){line=full;continue;}
   if(line){lines.push(line);line="";}
   if(ctx.measureText(word).width<=max){line=word;continue;}
   // Long pasted words or URLs still wrap within the page.
   for(const char of word){
    if(line&&ctx.measureText(line+char).width>max){lines.push(line);line="";}
    line+=char;
   }
  }
  lines.push(line);
 }
 return lines;
}

// The canvas keeps Spanish accents and other characters as rendered by the device.
export async function makeFaroAnswersPdf({title,activity,answers}){
 if(!answers.length)throw Error("No hay respuestas para exportar.");
 const canvas=document.createElement("canvas");
 canvas.width=WIDTH*SCALE;canvas.height=HEIGHT*SCALE;
 const ctx=canvas.getContext("2d",{alpha:false});
 if(!ctx)throw Error("No se pudo abrir el generador de PDF.");
 ctx.scale(SCALE,SCALE);
 const images=[];
 let y;
 const max=WIDTH-2*MARGIN;
 function line(text,font,color,x,baseline){
  ctx.font=font;ctx.fillStyle=color;ctx.fillText(text,x,baseline);
 }
 function start(){
  ctx.fillStyle="#fff";ctx.fillRect(0,0,WIDTH,HEIGHT);
  ctx.fillStyle="#173f36";ctx.fillRect(0,0,WIDTH,8);
  line("ACADEMIA NICTÉ HA  /  LA MUJER DEL FARO","bold 10px sans-serif","#31584a",MARGIN,46);
  line("Mis respuestas","bold 28px serif","#173f36",MARGIN,86);
  ctx.font="bold 15px sans-serif";y=115;
  for(const row of linesFor(ctx,title,max)){line(row,"bold 15px sans-serif","#173f36",MARGIN,y);y+=20;}
  if(images.length===0&&activity&&activity!==title){
   ctx.font="12px sans-serif";
   for(const row of linesFor(ctx,activity,max)){line(row,"12px sans-serif","#405c50",MARGIN,y);y+=17;}
  }
  ctx.fillStyle="#d6ded5";ctx.fillRect(MARGIN,y,max,1);y+=24;
 }
 async function finish(){
  line("Cuaderno personal  ·  "+(images.length+1),"11px sans-serif","#405c50",MARGIN,807);
  const jpeg=await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error("No se pudo generar una página.")),"image/jpeg",0.88));
  images.push(jpeg);
 }
 async function newPage(){await finish();start();}
 const questionFont="bold 12px sans-serif",answerFont="12px sans-serif";
 start();
 for(const {label,value} of answers){
  ctx.font=questionFont;
  const question=linesFor(ctx,label,max);
  if(y+question.length*17+18>BOTTOM&&question.length*17+18<BOTTOM-200)await newPage();
  for(const row of question){if(y>BOTTOM)await newPage();line(row,questionFont,"#173f36",MARGIN,y);y+=17;}
  y+=3;ctx.font=answerFont;
  for(const row of linesFor(ctx,value,max)){
   if(y>BOTTOM)await newPage();
   line(row,answerFont,"#262b26",MARGIN,y);y+=16;
  }
  y+=16;
 }
 await finish();
 return faroPdfFromJpegs(images,canvas.width,canvas.height);
}

export function faroPdfFromJpegs(images,pixelWidth,pixelHeight){
 const encoder=new TextEncoder(),parts=[],offsets=[0];let offset=0;
 const add=part=>{const data=typeof part==="string"?encoder.encode(part):part;parts.push(data);offset+=data.size??data.byteLength;};
 const obj=(id,...body)=>{offsets[id]=offset;add(id+" 0 obj\n");for(const part of body)add(part);add("\nendobj\n");};
 add("%PDF-1.4\n%âãÏÓ\n");
 obj(1,"<< /Type /Catalog /Pages 2 0 R >>");
 obj(2,"<< /Type /Pages /Count "+images.length+" /Kids ["+images.map((_,i)=>(3+i*3)+" 0 R").join(" ")+"] >>");
 images.forEach((image,i)=>{
  const page=3+i*3,draw="q\n"+WIDTH+" 0 0 "+HEIGHT+" 0 0 cm\n/Im0 Do\nQ\n";
  obj(page,"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+WIDTH+" "+HEIGHT+"] /Resources << /XObject << /Im0 "+(page+2)+" 0 R >> >> /Contents "+(page+1)+" 0 R >>");
  obj(page+1,"<< /Length "+draw.length+" >>\nstream\n"+draw+"endstream");
  obj(page+2,"<< /Type /XObject /Subtype /Image /Width "+pixelWidth+" /Height "+pixelHeight+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+image.size+" >>\nstream\n",image,"\nendstream");
 });
 const xref=offset;
 add("xref\n0 "+offsets.length+"\n0000000000 65535 f \n");
 for(const a of offsets.slice(1))add(String(a).padStart(10,"0")+" 00000 n \n");
 add("trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n");
 return new Blob(parts,{type:"application/pdf"});
}
