import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  adminChadhavaOrdersQuerySchema,
  chadhavaEventSchema,
  chadhavaItemSchema,
  updateChadhavaEventSchema,
  updateChadhavaItemSchema,
  uploadVideoSchema,
  UserRole,
} from '@poozari/shared';
import { Roles } from '../common/decorators';
import { RolesGuard } from '../common/roles.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ChadhavaService } from './chadhava.service';

/** Offering videos are filmed on a phone; the same ceiling as pandit uploads. */
const VIDEO_MAX_BYTES = 500 * 1024 * 1024;
const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.mov', '.m4v']);

@UseGuards(RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
@Controller('admin/chadhava')
export class ChadhavaAdminController {
  constructor(private readonly chadhava: ChadhavaService) {}

  @Get('events')
  listEvents() {
    return this.chadhava.adminListEvents();
  }

  @Post('events')
  createEvent(@Body(new ZodValidationPipe(chadhavaEventSchema)) body: any) {
    return this.chadhava.adminCreateEvent(body);
  }

  @Patch('events/:id')
  updateEvent(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateChadhavaEventSchema)) body: any,
  ) {
    return this.chadhava.adminUpdateEvent(id, body);
  }

  @Delete('events/:id')
  deleteEvent(@Param('id') id: string) {
    return this.chadhava.adminDeleteEvent(id);
  }

  @Post('events/:id/items')
  createItem(@Param('id') id: string, @Body(new ZodValidationPipe(chadhavaItemSchema)) body: any) {
    return this.chadhava.adminCreateItem(id, body);
  }

  @Patch('items/:id')
  updateItem(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateChadhavaItemSchema)) body: any,
  ) {
    return this.chadhava.adminUpdateItem(id, body);
  }

  @Delete('items/:id')
  deleteItem(@Param('id') id: string) {
    return this.chadhava.adminDeleteItem(id);
  }

  @Get('orders')
  listOrders(@Query(new ZodValidationPipe(adminChadhavaOrdersQuerySchema)) query: any) {
    return this.chadhava.adminListOrders(query);
  }

  @Post('orders/:id/video')
  uploadVideo(@Param('id') id: string, @Body(new ZodValidationPipe(uploadVideoSchema)) body: any) {
    return this.chadhava.adminUploadVideo(id, body);
  }

  /** Multipart upload, field name "file". */
  @Post('orders/:id/video-file')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: VIDEO_MAX_BYTES } }))
  uploadVideoFile(@Param('id') id: string, @UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('No video file provided (field "file")');
    const ext = (file.originalname.match(/\.[^.]+$/)?.[0] ?? '').toLowerCase();
    if (!file.mimetype?.startsWith('video/') || !VIDEO_EXTENSIONS.has(ext)) {
      throw new BadRequestException('Use an MP4, WebM or MOV video');
    }
    return this.chadhava.adminUploadVideoFile(id, file);
  }
}
