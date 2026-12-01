import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";
const read=(name:string)=>readFileSync(name,"utf8");
test("Native profile image optimization keeps the approved geometry and no persistent image cache",()=>{
 const image=read("src/components/ProfileImage.tsx");
 assert.match(image,/cachePolicy=\{publicMemory\?"memory":"none"\}/);
 assert.match(image,/cacheKey:memoryScope\+":"\+uri/);
 assert.match(image,/const publicMemory=!!memoryScope&&isPublicWalletImage\(uri\)/);
 assert.ok(!image.includes('"memory-disk"'));
 assert.match(image,/recyclingKey=\{uri\}/);
 assert.match(image,/animate&&!reduceMotion\?100:0/);
 assert.match(image,/Platform.OS==="web"/);
 assert.match(image,/userImageSource\(uri\)/);
 for(const path of ["src/components/PublicProfileAvatar.tsx","src/components/SavedJCardsGallery.tsx","src/components/JobinCard.tsx"])assert.match(read(path),/optimized/);
 const cover=read("src/components/JCardSharedCover.tsx");
 assert.match(cover,/key=\{current.url\} uri=\{current.url\} animate=\{false\}/);
 assert.match(read("src/components/JobinCard.tsx"),/fit="contain"/);
});

test("Avatar error state is scoped to the mounted image identity",()=>{
 const avatar=read("src/components/social-ui.tsx");
 assert.match(avatar,/return <AvatarContent key=\{props.uri\?\?""\} \{\.\.\.props\}\/>/);
 assert.match(avatar,/function AvatarContent[\s\S]*?useState<string\|undefined>\(\)/);
 assert.match(avatar,/uri&&failedUri!==uri/);
 assert.match(avatar,/onError=\{\(\)=>setFailedUri\(uri\)\}/);
});
