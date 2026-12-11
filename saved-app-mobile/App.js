import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Image, Linking, Platform, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View, KeyboardAvoidingView } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";

// Replace this with your public Vercel website URL (do not add /api/extract).
const API_BASE_URL = "https://savedappvercel-dirkxoc2c-99percentangel.vercel.app";
const API_URL = `${API_BASE_URL}/api/extract`;
const STORE = "saved-mobile:v1";
const LIMIT = 20;
const CATS = ["All", "Cafe", "Restaurant", "Street food", "Dessert", "Bar", "Attraction", "Hotel", "Shopping", "Other"];
const COLORS = { Cafe:"#FFD24D", Restaurant:"#FF8AC0", "Street food":"#FFB36B", Dessert:"#F3A6FF", Bar:"#9BD8FF", Attraction:"#B9F3C0", Hotel:"#C9C6FF", Shopping:"#FFE29A", Other:"#E3E3E3" };
const EMOJI = { Cafe:"☕", Restaurant:"🍽️", "Street food":"🌮", Dessert:"🍰", Bar:"🍹", Attraction:"🏞️", Hotel:"🛏️", Shopping:"🛍️", Other:"📍" };
const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

function Card({ item, onDelete }) {
  const q = encodeURIComponent([item.name,item.area,item.city].filter(Boolean).join(", "));
  return <View style={s.card}>
    <View style={s.cardTop}>
      <Text style={[s.pill,{backgroundColor:COLORS[item.category]||COLORS.Other}]}>{EMOJI[item.category]||"📍"} {item.category||"Other"}{item.demo?" · demo":""}</Text>
      <TouchableOpacity onPress={onDelete}><Text style={s.delete}>×</Text></TouchableOpacity>
    </View>
    <Text style={s.placeName}>{item.name}</Text>
    {!!(item.area||item.city) && <Text style={s.location}>{[item.area,item.city].filter(Boolean).join(" · ")}</Text>}
    {!!item.mustTry?.length && <View style={s.tags}>{item.mustTry.map((x,i)=><Text key={`${x}-${i}`} style={s.tag}>⭐ {x}</Text>)}</View>}
    {!!item.summary && <Text style={s.summary}>{item.summary}</Text>}
    <View style={s.actions}>
      <TouchableOpacity style={[s.button,s.primary,s.half]} onPress={()=>Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${q}`)}><Text style={s.buttonText}>📍 Google Maps</Text></TouchableOpacity>
      <TouchableOpacity style={[s.button,s.half]} onPress={()=>Linking.openURL(`https://waze.com/ul?q=${q}&navigate=yes`)}><Text style={s.buttonText}>🚗 Waze</Text></TouchableOpacity>
    </View>
  </View>;
}

export default function App() {
  const [cards,setCards]=useState([]);
  const [tab,setTab]=useState("add");
  const [caption,setCaption]=useState("");
  const [photo,setPhoto]=useState(null);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [filter,setFilter]=useState("All");
  const [search,setSearch]=useState("");

  useEffect(()=>{ (async()=>{try{const v=await AsyncStorage.getItem(STORE);if(v)setCards(JSON.parse(v));}catch{setMessage("Couldn't load saved places.");}})(); },[]);
  useEffect(()=>{AsyncStorage.setItem(STORE,JSON.stringify(cards)).catch(()=>setMessage("Couldn't save places on this device."));},[cards]);

  const used = cards.filter(c=>{const d=new Date(c.at),n=new Date();return d.getMonth()===n.getMonth()&&d.getFullYear()===n.getFullYear();}).length;
  const visible = useMemo(()=>cards.filter(c=>(filter==="All"||c.category===filter)&&[c.name,c.area,c.city,c.category,c.summary,...(c.mustTry||[])].join(" ").toLowerCase().includes(search.toLowerCase())),[cards,filter,search]);

  async function pickPhoto(){
    const permission=await ImagePicker.requestMediaLibraryPermissionsAsync();
    if(!permission.granted){Alert.alert("Photo access needed","Please allow Saved! to access your photos.");return;}
    const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:["images"],base64:true,quality:0.82});
    if(result.canceled||!result.assets?.[0])return;
    const a=result.assets[0];
    if(!a.base64){setMessage("Couldn't read that screenshot. Try another image.");return;}
    setPhoto({uri:a.uri,dataUrl:`data:${a.mimeType||"image/jpeg"};base64,${a.base64}`});
    setMessage("");
  }

  async function extract(){
    const text=caption.trim();
    if(!text&&!photo){setMessage("Paste a caption or choose a screenshot first.");return;}
    if(!photo&&/^https?:\/\/\S+$/.test(text)){setMessage("Links can't be opened yet. Paste the caption or choose a screenshot.");return;}
    if(used>=LIMIT){setMessage("You've used your 20 free saves this month.");return;}
    if(API_BASE_URL.includes("YOUR-SAVED-APP")){setMessage("Add your Vercel website address in App.js first. See README.md.");return;}
    setBusy(true);setMessage("Reading your post… 👀");
    try{
      const r=await fetch(API_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text,image:photo?.dataUrl||""})});
      const d=await r.json().catch(()=>({}));
      if(!r.ok)throw new Error(d.error||`Request failed (${r.status})`);
      if(!d.found||!d.name){setMessage("Couldn't spot a specific place. Try a clearer screenshot or full caption.");return;}
      setCards(old=>[{id:uid(),at:Date.now(),name:String(d.name).slice(0,80),area:String(d.area||"").slice(0,60),city:String(d.city||"").slice(0,60),category:COLORS[d.category]?d.category:"Other",mustTry:Array.isArray(d.mustTry)?d.mustTry.slice(0,3):[],summary:String(d.summary||"").slice(0,100)},...old]);
      setCaption("");setPhoto(null);setMessage("Saved! 🎉");setTab("saved");
    }catch(e){setMessage(e.message||"Something went wrong. Try again.");}
    finally{setBusy(false);}
  }

  function demo(){
    setCards(old=>[{id:uid(),at:Date.now(),name:"Cloud 9 Café",area:"Tanjung Aru",city:"Kota Kinabalu",category:"Cafe",mustTry:["Pandan latte","Gula Melaka croffle"],summary:"Sunset views and a dreamy pastel interior.",demo:true},...old]);
    setTab("saved");setMessage("");
  }
  function remove(id){Alert.alert("Remove saved place?","This place will be removed from this device.",[{text:"Cancel",style:"cancel"},{text:"Remove",style:"destructive",onPress:()=>setCards(old=>old.filter(c=>c.id!==id))}]);}

  return <SafeAreaView style={s.safe}>
    <StatusBar barStyle="dark-content" backgroundColor="#F6F5EE"/>
    <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==="ios"?"padding":undefined}>
      <ScrollView contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
        <View style={s.header}><Text style={s.logo}>Saved!</Text><Text style={s.counter}>{used}/{LIMIT} free saves</Text></View>
        <Text style={s.subtitle}>Save a post. Find the place. 📍</Text>
        <View style={s.tabs}>
          <TouchableOpacity style={[s.tab,tab==="add"&&s.activeTab]} onPress={()=>{setTab("add");setMessage("");}}><Text style={[s.tabText,tab==="add"&&s.activeTabText]}>✨ Add</Text></TouchableOpacity>
          <TouchableOpacity style={[s.tab,tab==="saved"&&s.activeTab]} onPress={()=>{setTab("saved");setMessage("");}}><Text style={[s.tabText,tab==="saved"&&s.activeTabText]}>📌 Saved ({cards.length})</Text></TouchableOpacity>
        </View>
        {tab==="add"?<View style={s.panel}>
          <Text style={s.heading}>Drop a post 👀</Text>
          <TextInput value={caption} onChangeText={setCaption} multiline textAlignVertical="top" placeholder="Paste the caption from TikTok or Instagram…" placeholderTextColor="#718071" style={s.textarea}/>
          {photo&&<View><Image source={{uri:photo.uri}} style={s.preview}/><TouchableOpacity onPress={()=>setPhoto(null)}><Text style={s.removePhoto}>Remove photo ×</Text></TouchableOpacity></View>}
          <TouchableOpacity style={s.button} onPress={pickPhoto}><Text style={s.buttonText}>📸 Choose screenshot</Text></TouchableOpacity>
          <TouchableOpacity style={[s.button,s.primary,s.full]} onPress={extract} disabled={busy}>{busy?<ActivityIndicator color="#1C2E1C"/>:<Text style={s.buttonText}>Make my card ✨</Text>}</TouchableOpacity>
          <TouchableOpacity style={[s.button,s.full]} onPress={demo}><Text style={s.buttonText}>Try a demo</Text></TouchableOpacity>
          {!!message&&<Text style={s.message}>{message}</Text>}
          <Text style={s.hint}>A screenshot or full caption works best. Social-media links can't be opened automatically yet.</Text>
        </View>:<View>
          <TextInput value={search} onChangeText={setSearch} placeholder="Search cafés, dishes, places…" placeholderTextColor="#718071" style={s.search}/>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}>
            {CATS.filter(c=>c==="All"||cards.some(x=>x.category===c)).map(c=><TouchableOpacity key={c} onPress={()=>setFilter(c)} style={[s.filter,filter===c&&s.selectedFilter]}><Text style={[s.filterText,filter===c&&s.selectedFilterText]}>{c}</Text></TouchableOpacity>)}
          </ScrollView>
          {visible.map(item=><Card key={item.id} item={item} onDelete={()=>remove(item.id)}/>)}
          {cards.length===0?<Text style={s.empty}>Nothing saved yet 🫥{"\n"}Add your first post!</Text>:visible.length===0?<Text style={s.empty}>No places match your search.</Text>:null}
          <View style={s.premium}><Text style={s.premiumTitle}>Saved! Premium ✨</Text><Text style={s.premiumText}>Unlimited saves, shared group lists and map view. Coming soon.</Text></View>
        </View>}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const s=StyleSheet.create({
  safe:{flex:1,backgroundColor:"#F6F5EE"},container:{width:"100%",maxWidth:520,alignSelf:"center",padding:18,paddingBottom:42},
  header:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",gap:8},logo:{fontSize:52,fontWeight:"900",letterSpacing:-2,color:"#1C2E1C"},counter:{backgroundColor:"#FFD24D",borderWidth:2,borderColor:"#1C2E1C",borderRadius:30,paddingVertical:6,paddingHorizontal:11,fontWeight:"900",color:"#1C2E1C",overflow:"hidden"},
  subtitle:{fontSize:19,fontWeight:"900",color:"#1C2E1C",marginTop:8},tabs:{flexDirection:"row",gap:9,marginTop:20,marginBottom:18},tab:{flex:1,padding:12,borderWidth:2,borderColor:"#1C2E1C",borderRadius:14,alignItems:"center",backgroundColor:"#FFF"},activeTab:{backgroundColor:"#1C2E1C"},tabText:{fontWeight:"900",color:"#1C2E1C"},activeTabText:{color:"#F6F5EE"},
  panel:{backgroundColor:"#FFF",borderWidth:2,borderColor:"#1C2E1C",borderRadius:22,padding:16,shadowColor:"#1C2E1C",shadowOffset:{width:4,height:4},shadowOpacity:1,shadowRadius:0,elevation:4},heading:{fontSize:25,fontWeight:"900",color:"#1C2E1C",marginBottom:12},
  textarea:{minHeight:126,borderWidth:2,borderColor:"#1C2E1C",borderRadius:14,padding:12,fontSize:16,color:"#1C2E1C",backgroundColor:"#F6F5EE"},preview:{width:"100%",height:190,resizeMode:"contain",marginTop:12,backgroundColor:"#F6F5EE",borderRadius:14},removePhoto:{fontWeight:"800",color:"#1C2E1C",paddingVertical:7},
  button:{borderWidth:2,borderColor:"#1C2E1C",borderRadius:14,paddingVertical:13,paddingHorizontal:12,alignItems:"center",justifyContent:"center",backgroundColor:"#FFF",marginTop:11},primary:{backgroundColor:"#D4F08A",shadowColor:"#1C2E1C",shadowOffset:{width:3,height:3},shadowOpacity:1,shadowRadius:0,elevation:3},full:{marginTop:12},buttonText:{fontWeight:"900",color:"#1C2E1C",fontSize:15},message:{marginTop:12,color:"#1C2E1C",fontWeight:"800",lineHeight:21},hint:{marginTop:12,color:"#5B6B5B",fontSize:13,lineHeight:19},
  search:{borderWidth:2,borderColor:"#1C2E1C",borderRadius:14,padding:12,fontSize:16,color:"#1C2E1C",backgroundColor:"#FFF"},filters:{gap:8,paddingVertical:12},filter:{borderWidth:2,borderColor:"#1C2E1C",borderRadius:30,paddingVertical:7,paddingHorizontal:13,backgroundColor:"#FFF"},selectedFilter:{backgroundColor:"#1C2E1C"},filterText:{fontWeight:"800",color:"#1C2E1C"},selectedFilterText:{color:"#F6F5EE"},
  card:{backgroundColor:"#FFF",borderWidth:2,borderColor:"#1C2E1C",borderRadius:22,padding:16,marginBottom:18,shadowColor:"#1C2E1C",shadowOffset:{width:4,height:4},shadowOpacity:1,shadowRadius:0,elevation:4},cardTop:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},pill:{borderWidth:2,borderColor:"#1C2E1C",borderRadius:30,paddingVertical:4,paddingHorizontal:10,overflow:"hidden",fontSize:12,fontWeight:"900",color:"#1C2E1C"},delete:{fontSize:25,fontWeight:"800",color:"#1C2E1C",paddingHorizontal:8},placeName:{fontSize:23,fontWeight:"900",color:"#1C2E1C",marginTop:8},location:{fontWeight:"800",color:"#5B6B5B"},tags:{flexDirection:"row",flexWrap:"wrap",gap:6,marginTop:10},tag:{backgroundColor:"#F6F5EE",borderWidth:1,borderStyle:"dashed",borderColor:"#1C2E1C",borderRadius:10,padding:5,fontSize:12,color:"#1C2E1C"},summary:{marginTop:10,color:"#1C2E1C",lineHeight:20},actions:{flexDirection:"row",gap:8,marginTop:14},half:{flex:1,paddingHorizontal:5},empty:{textAlign:"center",paddingVertical:34,color:"#1C2E1C",fontWeight:"800",lineHeight:25},premium:{backgroundColor:"#FFD24D",borderWidth:2,borderColor:"#1C2E1C",borderRadius:22,padding:16,marginTop:5},premiumTitle:{fontSize:21,fontWeight:"900",color:"#1C2E1C"},premiumText:{marginTop:5,color:"#1C2E1C",lineHeight:20}
});
