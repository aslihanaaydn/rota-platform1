import { Module } from "@nestjs/common";
import { ConversationsModule } from "../conversations/conversations.module";
import { EmbedModule } from "../embed/embed.module";
import { UsersModule } from "../users/users.module";
import { BotController } from "./bot.controller";
import { BotService } from "./bot.service";

@Module({
  imports: [ConversationsModule, EmbedModule, UsersModule],
  controllers: [BotController],
  providers: [BotService],
})
export class BotModule {}
