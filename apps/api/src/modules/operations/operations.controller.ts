import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpException,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
} from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { OperationsError, OperationsService } from "@serviceflow/application";
import type { Response } from "express";

import { requestIdOf } from "../../request-id";
import type { RequestWithAuth } from "../identity/identity.guard";
import {
  CreateAddressDto,
  CreateConsentDto,
  CreateCustomerDto,
  CreateDeviceDto,
  CreateRequestDto,
  CreateServiceTypeDto,
  ListQueryDto,
  TransitionRequestDto,
  UpdateCustomerDto,
  UpdateServiceTypeDto,
} from "./operations.dto";
import { OPERATIONS } from "./operations.tokens";

@ApiTags("operations")
@Controller()
export class OperationsController {
  constructor(@Inject(OPERATIONS) private readonly operations: OperationsService) {}

  @Get("service-types")
  async listServiceTypes(@Query() query: ListQueryDto, @Req() request: RequestWithAuth) {
    const page = await this.run(request, (auth) => this.operations.listServiceTypes(auth, query.limit ?? 25, query.cursor));
    return { data: page.items, meta: { requestId: requestIdOf(request), nextCursor: page.nextCursor } };
  }

  @Post("service-types")
  @HttpCode(201)
  async createServiceType(@Body() body: CreateServiceTypeDto, @Req() request: RequestWithAuth) {
    const data = await this.run(request, (auth) => this.operations.createServiceType(auth, requestIdOf(request), body));
    return { data, meta: { requestId: requestIdOf(request) } };
  }

  @Patch("service-types/:id")
  async updateServiceType(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: UpdateServiceTypeDto,
    @Req() request: RequestWithAuth,
  ) {
    const data = await this.run(request, (auth) => this.operations.updateServiceType(auth, requestIdOf(request), id, body));
    return { data, meta: { requestId: requestIdOf(request) } };
  }

  @Get("customers")
  async listCustomers(@Query() query: ListQueryDto, @Req() request: RequestWithAuth) {
    const page = await this.run(request, (auth) => this.operations.listCustomers(auth, query.limit ?? 25, query.cursor));
    return { data: page.items, meta: { requestId: requestIdOf(request), nextCursor: page.nextCursor } };
  }

  @Post("customers")
  @HttpCode(201)
  async createCustomer(@Body() body: CreateCustomerDto, @Req() request: RequestWithAuth) {
    const data = await this.run(request, (auth) => this.operations.createCustomer(auth, requestIdOf(request), body));
    return { data, meta: { requestId: requestIdOf(request) } };
  }

  @Get("customers/:id")
  async getCustomer(@Param("id", ParseUUIDPipe) id: string, @Req() request: RequestWithAuth) {
    const data = await this.run(request, (auth) => this.operations.getCustomer(auth, id));
    return { data, meta: { requestId: requestIdOf(request) } };
  }

  @Patch("customers/:id")
  async updateCustomer(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: UpdateCustomerDto,
    @Req() request: RequestWithAuth,
  ) {
    const data = await this.run(request, (auth) => this.operations.updateCustomer(auth, requestIdOf(request), id, body));
    return { data, meta: { requestId: requestIdOf(request) } };
  }

  @Post("customers/:id/archive")
  @HttpCode(200)
  async archiveCustomer(@Param("id", ParseUUIDPipe) id: string, @Req() request: RequestWithAuth) {
    const data = await this.run(request, (auth) => this.operations.archiveCustomer(auth, requestIdOf(request), id));
    return { data, meta: { requestId: requestIdOf(request) } };
  }

  @Get("customers/:id/addresses")
  async listAddresses(@Param("id", ParseUUIDPipe) id: string, @Req() request: RequestWithAuth) {
    const data = await this.run(request, (auth) => this.operations.listAddresses(auth, id));
    return { data, meta: { requestId: requestIdOf(request) } };
  }

  @Post("customers/:id/addresses")
  @HttpCode(201)
  async createAddress(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: CreateAddressDto,
    @Req() request: RequestWithAuth,
  ) {
    const data = await this.run(request, (auth) => this.operations.createAddress(auth, requestIdOf(request), id, body));
    return { data, meta: { requestId: requestIdOf(request) } };
  }

  @Post("addresses/:id/archive")
  @HttpCode(200)
  async archiveAddress(@Param("id", ParseUUIDPipe) id: string, @Req() request: RequestWithAuth) {
    const data = await this.run(request, (auth) => this.operations.archiveAddress(auth, requestIdOf(request), id));
    return { data, meta: { requestId: requestIdOf(request) } };
  }

  @Get("customers/:id/devices")
  async listDevices(@Param("id", ParseUUIDPipe) id: string, @Req() request: RequestWithAuth) {
    const data = await this.run(request, (auth) => this.operations.listDevices(auth, id));
    return { data, meta: { requestId: requestIdOf(request) } };
  }

  @Post("customers/:id/devices")
  @HttpCode(201)
  async createDevice(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: CreateDeviceDto,
    @Req() request: RequestWithAuth,
  ) {
    const data = await this.run(request, (auth) => this.operations.createDevice(auth, requestIdOf(request), id, body));
    return { data, meta: { requestId: requestIdOf(request) } };
  }

  @Get("customers/:id/consents")
  async listConsents(@Param("id", ParseUUIDPipe) id: string, @Req() request: RequestWithAuth) {
    const data = await this.run(request, (auth) => this.operations.listConsents(auth, id));
    return { data, meta: { requestId: requestIdOf(request) } };
  }

  @Post("customers/:id/consents")
  @HttpCode(201)
  async appendConsent(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: CreateConsentDto,
    @Req() request: RequestWithAuth,
  ) {
    const data = await this.run(request, (auth) => this.operations.appendConsent(auth, requestIdOf(request), id, body));
    return { data, meta: { requestId: requestIdOf(request) } };
  }

  @Get("requests")
  async listRequests(@Query() query: ListQueryDto, @Req() request: RequestWithAuth) {
    const page = await this.run(request, (auth) => this.operations.listRequests(auth, query.limit ?? 25, query.cursor));
    return { data: page.items, meta: { requestId: requestIdOf(request), nextCursor: page.nextCursor } };
  }

  @Post("requests")
  @HttpCode(201)
  async createRequest(@Body() body: CreateRequestDto, @Req() request: RequestWithAuth) {
    const data = await this.run(request, (auth) => this.operations.createRequest(auth, requestIdOf(request), body));
    return { data, meta: { requestId: requestIdOf(request) } };
  }

  @Get("requests/:id")
  async getRequest(@Param("id", ParseUUIDPipe) id: string, @Req() request: RequestWithAuth) {
    const data = await this.run(request, (auth) => this.operations.getRequest(auth, id));
    return { data, meta: { requestId: requestIdOf(request) } };
  }

  @Post("requests/:id/transition")
  @HttpCode(200)
  async transitionRequest(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: TransitionRequestDto,
    @Req() request: RequestWithAuth,
  ) {
    const data = await this.run(request, (auth) => this.operations.transitionRequest(auth, requestIdOf(request), id, body));
    return { data, meta: { requestId: requestIdOf(request) } };
  }

  @Post("requests/:id/convert")
  async convertRequest(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() request: RequestWithAuth,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.run(request, (auth) => this.operations.convertRequest(auth, requestIdOf(request), id));
    response.status(result.created ? 201 : 200);
    return { data: result.job, meta: { requestId: requestIdOf(request) } };
  }

  @Get("jobs")
  async listJobs(@Query() query: ListQueryDto, @Req() request: RequestWithAuth) {
    const page = await this.run(request, (auth) => this.operations.listJobs(auth, query.limit ?? 25, query.cursor));
    return { data: page.items, meta: { requestId: requestIdOf(request), nextCursor: page.nextCursor } };
  }

  @Get("jobs/:id")
  async getJob(@Param("id", ParseUUIDPipe) id: string, @Req() request: RequestWithAuth) {
    const data = await this.run(request, (auth) => this.operations.getJob(auth, id));
    return { data, meta: { requestId: requestIdOf(request) } };
  }

  private async run<T>(
    request: RequestWithAuth,
    work: (auth: NonNullable<RequestWithAuth["auth"]>) => Promise<T>,
  ): Promise<T> {
    if (!request.auth) {
      throw this.asHttp(new OperationsError("UNAUTHENTICATED", 401, "Authentication is required."), request);
    }
    try {
      return await work(request.auth);
    } catch (error) {
      throw this.asHttp(error, request);
    }
  }

  private asHttp(error: unknown, request: RequestWithAuth): HttpException {
    if (error instanceof HttpException) {
      return error;
    }
    if (error instanceof OperationsError) {
      return new HttpException(
        { error: { code: error.code, message: error.message }, requestId: requestIdOf(request) },
        error.status,
      );
    }
    throw error;
  }
}
