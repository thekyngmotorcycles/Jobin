import {router,useLocalSearchParams} from "expo-router";
import {ConversationPane} from "../components/ConversationPane";
export default function DirectMessage(){
 const {user,name,conversation}=useLocalSearchParams<{user?:string;name?:string;conversation?:string}>();
 return <ConversationPane key={String(user)+":"+String(conversation??"")} user={user} name={name} conversation={conversation} onClose={()=>router.back()}/>;
}
