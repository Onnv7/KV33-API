import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Res,
  StreamableFile,
  UploadedFiles,
  UseFilters,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { ApiNoContentResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { isUUID } from 'class-validator';
import type { Response } from 'express';
import { Role } from '../../../shared/domain/enums';
import { AppController } from '../../../shared/http/app.controller';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import { HasAuthorize } from '../../../shared/http/decorators/role.decorator';
import type { FacilityUser } from '../application/facility-access';
import { FacilityPlanService } from '../application/facility-plan-service';
import { FacilityPlanError, planImageLimits } from '../domain/facility-plan';
import { FacilityPlanExceptionFilter } from './facility-plan-exception.filter';
import {
  ApiPlanCaption,
  ApiPlanFacility,
  ApiPlanFile,
  ApiPlanImage,
  ApiPlanList,
  ApiPlanOrder,
  ApiPlanUpload,
  FacilityPlanResponse,
  FacilityPlanUsageResponse,
} from './facility-plan.swagger';
import { facilityUpdateRoles } from './facility.swagger';

const planPath = ':facilityId/plans';
const imagePath = planPath + '/:imageId';
const cacheControl = 'private, max-age=86400';

function planId(id: string, label: string) {
  if (!isUUID(id))
    throw new FacilityPlanError('invalid', `Mã ${label} không hợp lệ.`);
  return id.toLowerCase();
}

function batch(value: unknown) {
  if (typeof value !== 'string' || !value.trim())
    throw new FacilityPlanError('invalid', 'Vui lòng chọn đợt quản lý.');
  return value;
}

function streamPlan(
  response: Response,
  { stream, mime, size }: Awaited<ReturnType<FacilityPlanService['open']>>,
) {
  response.setHeader('Cache-Control', cacheControl);
  response.vary('Authorization');
  return new StreamableFile(stream, { type: mime, length: size });
}

@ApiTags('FACILITY')
@Controller('facility')
@UseFilters(FacilityPlanExceptionFilter)
export class FacilityPlanController extends AppController {
  constructor(private readonly plans: FacilityPlanService) {
    super();
  }

  @Get('plans/usage')
  @ApiConfigApp({
    summary: 'Dung lượng sơ đồ mặt bằng',
    roles: [Role.ADMIN],
    dataType: FacilityPlanUsageResponse,
  })
  async usage() {
    return {
      message: 'Đã lấy dung lượng sơ đồ mặt bằng.',
      data: await this.plans.usage(),
    };
  }

  @Get(planPath)
  @ApiPlanList('Danh sách ảnh sơ đồ mặt bằng')
  async list(
    @Param('facilityId') id: string,
    @Query('batchId') batchId: unknown,
  ) {
    return {
      message: 'Đã lấy danh sách ảnh sơ đồ mặt bằng.',
      data: await this.plans.list(planId(id, 'cơ sở'), batch(batchId)),
    };
  }

  @Post(planPath)
  @ApiPlanFacility()
  @ApiPlanUpload()
  @ApiConfigApp({
    summary: 'Tải lên ảnh sơ đồ mặt bằng',
    roles: facilityUpdateRoles,
    status: HttpStatus.CREATED,
    dataType: FacilityPlanResponse,
  })
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'image', maxCount: 1 },
        { name: 'thumb', maxCount: 1 },
      ],
      {
        limits: {
          fileSize: planImageLimits.image + 1,
          files: 2,
          fields: 1,
          fieldSize: 401,
        },
      },
    ),
  )
  async upload(
    @Req() { user }: { user: FacilityUser },
    @Param('facilityId') facilityId: string,
    @Query('batchId') batchId: unknown,
    @UploadedFiles()
    files:
      | { image?: Express.Multer.File[]; thumb?: Express.Multer.File[] }
      | undefined,
    @Body() body: { caption?: unknown } | undefined,
  ) {
    return {
      message: 'Đã tải lên ảnh sơ đồ mặt bằng.',
      data: await this.plans.upload(
        user,
        planId(facilityId, 'cơ sở'),
        batch(batchId),
        {
          image: files?.image?.[0]?.buffer,
          thumb: files?.thumb?.[0]?.buffer,
          caption: body?.caption,
        },
      ),
    };
  }

  @Patch(imagePath)
  @ApiPlanImage()
  @ApiPlanCaption()
  @ApiConfigApp({
    summary: 'Cập nhật chú thích ảnh sơ đồ mặt bằng',
    roles: facilityUpdateRoles,
    dataType: FacilityPlanResponse,
  })
  async caption(
    @Req() { user }: { user: FacilityUser },
    @Param('facilityId') facilityId: string,
    @Query('batchId') batchId: unknown,
    @Param('imageId') imageId: string,
    @Body() body: { caption?: unknown } | undefined,
  ) {
    return {
      message: 'Đã cập nhật chú thích ảnh.',
      data: await this.plans.caption(
        user,
        planId(facilityId, 'cơ sở'),
        batch(batchId),
        planId(imageId, 'ảnh'),
        body?.caption,
      ),
    };
  }

  @Put(planPath + '/order')
  @ApiPlanOrder()
  @ApiPlanList('Sắp xếp ảnh sơ đồ mặt bằng', facilityUpdateRoles)
  async reorder(
    @Req() { user }: { user: FacilityUser },
    @Param('facilityId') facilityId: string,
    @Query('batchId') batchId: unknown,
    @Body() body: { ids?: unknown } | undefined,
  ) {
    return {
      message: 'Đã cập nhật thứ tự ảnh.',
      data: await this.plans.reorder(
        user,
        planId(facilityId, 'cơ sở'),
        batch(batchId),
        body?.ids,
      ),
    };
  }

  @Delete(imagePath)
  @HttpCode(HttpStatus.NO_CONTENT)
  @HasAuthorize(facilityUpdateRoles)
  @ApiPlanImage()
  @ApiOperation({ summary: 'Xóa ảnh sơ đồ mặt bằng' })
  @ApiNoContentResponse()
  async remove(
    @Req() { user }: { user: FacilityUser },
    @Param('facilityId') facilityId: string,
    @Query('batchId') batchId: unknown,
    @Param('imageId') imageId: string,
  ) {
    await this.plans.remove(
      user,
      planId(facilityId, 'cơ sở'),
      batch(batchId),
      planId(imageId, 'ảnh'),
    );
  }

  @Get(imagePath + '/file')
  @ApiPlanFile('Xem ảnh sơ đồ mặt bằng')
  async file(
    @Res({ passthrough: true }) response: Response,
    @Param('facilityId') facilityId: string,
    @Query('batchId') batchId: unknown,
    @Param('imageId') imageId: string,
  ) {
    return streamPlan(
      response,
      await this.plans.open(
        planId(facilityId, 'cơ sở'),
        batch(batchId),
        planId(imageId, 'ảnh'),
        'image',
      ),
    );
  }

  @Get(imagePath + '/thumb')
  @ApiPlanFile('Xem ảnh thu nhỏ của sơ đồ mặt bằng')
  async thumb(
    @Res({ passthrough: true }) response: Response,
    @Param('facilityId') facilityId: string,
    @Query('batchId') batchId: unknown,
    @Param('imageId') imageId: string,
  ) {
    return streamPlan(
      response,
      await this.plans.open(
        planId(facilityId, 'cơ sở'),
        batch(batchId),
        planId(imageId, 'ảnh'),
        'thumb',
      ),
    );
  }
}
