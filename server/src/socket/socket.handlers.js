import mongoose from "mongoose"
import Membership from "../models/Membership.js";


export const registerSocketHandlers=(socket)=>{
    socket.on("organization:join", async (organizationId,callback)=>{
        try{
        if(!mongoose.isValidObjectId(organizationId)){
            throw new Error("Invalid organization ID");
        }

        const userId=socket.data.user.id
        const membership = await Membership.findOne({ 
            user: userId,
            organization: organizationId,
            status:"active"
        });

        if(!membership){
            throw new Error("Membership not found");
        }
        await socket.join(`organization:${organizationId}`)
        if (typeof callback === "function") {
            callback({ success:true,
                message: "Successfully joined organization room"
             });
        }
    }
    catch(error){
    if(typeof callback === "function"){
       callback({
            success: false,
            message: error.message,
        });}
    }
})}
