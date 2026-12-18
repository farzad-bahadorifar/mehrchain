import {
  ArgumentsHost,
  BadRequestException,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { AllExceptionsFilter } from './all-exceptions.filter';

describe('AllExceptionsFilter', () => {
  let filter: AllExceptionsFilter;

  const mockJson = jest.fn();
  const mockStatus = jest.fn().mockReturnValue({ json: mockJson });
  const mockGetHeader = jest.fn();
  const mockSetHeader = jest.fn();
  const mockGetResponse = jest.fn().mockReturnValue({
    status: mockStatus,
    getHeader: mockGetHeader,
    setHeader: mockSetHeader,
  });
  const mockGetRequest = jest.fn().mockReturnValue({ url: '/api/test' });

  const mockArgumentsHost: ArgumentsHost = {
    switchToHttp: jest.fn().mockReturnValue({
      getResponse: mockGetResponse,
      getRequest: mockGetRequest,
    }),
  } as unknown as ArgumentsHost;

  beforeEach(() => {
    filter = new AllExceptionsFilter();
    jest.clearAllMocks();
  });

  it('should format HttpException into uniform JSON response', () => {
    const exception = new HttpException('Forbidden resource', HttpStatus.FORBIDDEN);

    filter.catch(exception, mockArgumentsHost);

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.FORBIDDEN);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HttpStatus.FORBIDDEN,
        message: 'Forbidden resource',
        path: '/api/test',
      }),
    );
  });

  it('should preserve 400 validation exception details', () => {
    const exception = new BadRequestException(['title must not be empty']);

    filter.catch(exception, mockArgumentsHost);

    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HttpStatus.BAD_REQUEST,
        message: ['title must not be empty'],
        error: 'Bad Request',
        path: '/api/test',
      }),
    );
  });

  it('should preserve 429 Retry-After and Cache-Control headers', () => {
    mockGetHeader.mockImplementation((name: string) =>
      name === 'Retry-After-auth' ? '42' : undefined,
    );
    const exception = new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS);

    filter.catch(exception, mockArgumentsHost);

    expect(mockSetHeader).toHaveBeenCalledWith('Retry-After', '42');
    expect(mockSetHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.TOO_MANY_REQUESTS);
    expect(mockJson).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        message: 'Too many requests',
        path: '/api/test',
      }),
    );
  });

  it('should return a safe static 500 message without leaking unknown Error messages or stack', () => {
    const loggerSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    const syntheticMarker = 'SYNTHETIC_INTERNAL_MARKER_98123';
    const error = new Error(`Prisma failure ${syntheticMarker} on users table`);

    filter.catch(error, mockArgumentsHost);

    expect(loggerSpy).toHaveBeenCalledWith(
      expect.stringContaining(syntheticMarker),
      expect.any(String),
    );
    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    const payload = mockJson.mock.calls[0][0];
    expect(payload).toEqual(
      expect.objectContaining({
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        message: 'Internal server error occurred. Please try again later.',
        error: 'InternalServerError',
        path: '/api/test',
      }),
    );
    expect(JSON.stringify(payload)).not.toContain(syntheticMarker);
    expect(payload.stack).toBeUndefined();
    loggerSpy.mockRestore();
  });

  it('should return a safe static 500 message for non-Error thrown values', () => {
    const loggerSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    const syntheticMarker = 'SYNTHETIC_NON_ERROR_4567';

    filter.catch(syntheticMarker, mockArgumentsHost);

    expect(loggerSpy).toHaveBeenCalledWith(expect.stringContaining(syntheticMarker));
    expect(mockStatus).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    const payload = mockJson.mock.calls[0][0];
    expect(payload.message).toBe('Internal server error occurred. Please try again later.');
    expect(JSON.stringify(payload)).not.toContain(syntheticMarker);
    loggerSpy.mockRestore();
  });
});
